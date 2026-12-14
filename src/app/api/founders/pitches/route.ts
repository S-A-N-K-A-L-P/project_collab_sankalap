import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import FounderProfile from "@/models/FounderProfile";
import FounderPitch from "@/models/FounderPitch";
import User from "@/models/User";
import crypto from "node:crypto";
import { type FounderMatchInput, scoreFounderCompatibility } from "@/lib/founderMatching";

interface LeanPitchRecord {
  _id: unknown;
  fromUserId: unknown;
  toUserId: unknown;
  status: string;
  [key: string]: unknown;
}

/** GET /api/founders/pitches — incoming, sent, and matched founders */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    await dbConnect();

    const pitches = await FounderPitch.find({
      $or: [{ fromUserId: session.id }, { toUserId: session.id }],
    })
      .sort({ updatedAt: -1 })
      .lean<LeanPitchRecord[]>();

    const otherIds = Array.from(
      new Set(
        pitches.map((p) => (String(p.fromUserId) === session.id ? String(p.toUserId) : String(p.fromUserId)))
      )
    );
    const profiles = await FounderProfile.find({ userId: { $in: otherIds } })
      .select("-stealthDomains")
      .lean();
    const profileMap = new Map(profiles.map((p) => [String(p.userId), p]));

    const enrich = (p: LeanPitchRecord) => {
      const isMine = String(p.fromUserId) === session.id;
      const otherId = isMine ? String(p.toUserId) : String(p.fromUserId);
      return {
        ...p,
        direction: isMine ? "sent" : "received",
        otherProfile: profileMap.get(otherId) ?? null,
      };
    };

    const enriched = pitches.map(enrich);
    return NextResponse.json({
      incoming: enriched.filter((p) => p.direction === "received" && p.status === "pending"),
      sent: enriched.filter((p) => p.direction === "sent" && p.status === "pending"),
      matches: enriched.filter((p) => p.status === "accepted"),
      capabilities: session.capabilities,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/** POST /api/founders/pitches — send a structured 3-prompt pitch with RBAC quota enforcement */
export async function POST(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const toUserId = String(body.toUserId ?? "").trim();
    const whyAlign = String(body.whyAlign ?? "").trim();
    const whatIBring = String(body.whatIBring ?? "").trim();
    const agenda = String(body.agenda ?? "").trim();

    if (!toUserId || toUserId === session.id || !whyAlign || !whatIBring) {
      return NextResponse.json(
        { message: "Provide why your thesis aligns and what you bring to the partnership." },
        { status: 400 }
      );
    }

    await dbConnect();

    // Enforce role-based active pitch quota
    const limit = session.capabilities.maxActivePitches;
    if (limit !== null) {
      const activeCount = await FounderPitch.countDocuments({
        fromUserId: session.id,
        status: "pending",
        toUserId: { $ne: toUserId },
      });
      if (activeCount >= limit) {
        return NextResponse.json(
          {
            message: `${session.capabilities.roleLabel} accounts can keep up to ${limit} active outgoing pitches. Withdraw an old pitch or upgrade to SANKALP Member / Founder Pro.`,
          },
          { status: 403 }
        );
      }
    }

    let [mine, theirs] = await Promise.all([
      FounderProfile.findOne({ userId: session.id }).lean<FounderMatchInput | null>(),
      FounderProfile.findOne({ userId: toUserId }).lean<FounderMatchInput | null>(),
    ]);
    if (!theirs) {
      // Auto-provision a dossier if pitching an existing S.A.N.K.A.L.P. community builder
      const targetUser = await User.findById(toUserId)
        .select("name handle location bio skills github techStackPreference role")
        .lean<{
          name?: string;
          handle?: string;
          location?: string;
          bio?: string;
          skills?: string[];
          github?: string;
          techStackPreference?: string;
          role?: string;
        } | null>();
      if (!targetUser) {
        return NextResponse.json({ message: "Founder profile not found." }, { status: 404 });
      }
      const slugBase = (targetUser.handle || targetUser.name || "founder")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 20);
      const created = await FounderProfile.create({
        userId: toUserId,
        handle: `${slugBase || "founder"}-${crypto.randomBytes(2).toString("hex")}`,
        fullName: targetUser.name || "S.A.N.K.A.L.P. Builder",
        headline: targetUser.bio || "S.A.N.K.A.L.P. Community Builder",
        city: targetUser.location || "India",
        skills: targetUser.skills || [],
        githubUrl: targetUser.github || "",
        primaryVertical: body.vertical || "AI & SaaS",
        themeId: "alabaster",
        verifiedSources: {
          github: Boolean(targetUser.github),
          sankalpVerified: targetUser.role !== "user",
        },
      });
      theirs = created.toObject() as unknown as FounderMatchInput;
    }

    const compatibilityScore = mine
      ? scoreFounderCompatibility(mine, theirs).total
      : 78;

    const pitch = await FounderPitch.findOneAndUpdate(
      { fromUserId: session.id, toUserId },
      {
        $set: {
          vertical: body.vertical || theirs.primaryVertical,
          whyAlign,
          whatIBring,
          agenda,
          compatibilityScore,
          status: "pending",
          respondedAt: null,
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({ pitch }, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Could not send pitch";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 400 }
    );
  }
}

/** PATCH /api/founders/pitches — accept, decline, or withdraw a pitch */
export async function PATCH(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const { pitchId, action } = await req.json();
    if (!pitchId || !["accept", "decline", "withdraw"].includes(action)) {
      return NextResponse.json({ message: "Valid pitchId and action are required." }, { status: 400 });
    }

    await dbConnect();
    const pitch = await FounderPitch.findById(pitchId);
    if (!pitch) {
      return NextResponse.json({ message: "Pitch not found." }, { status: 404 });
    }

    if (action === "withdraw") {
      if (String(pitch.fromUserId) !== session.id) {
        return NextResponse.json({ message: "Only the sender can withdraw." }, { status: 403 });
      }
      pitch.status = "withdrawn";
    } else {
      if (String(pitch.toUserId) !== session.id) {
        return NextResponse.json({ message: "Only the recipient can respond." }, { status: 403 });
      }
      pitch.status = action === "accept" ? "accepted" : "declined";
      pitch.respondedAt = new Date();
    }

    await pitch.save();
    return NextResponse.json({ pitch });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to update pitch";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 400 }
    );
  }
}
