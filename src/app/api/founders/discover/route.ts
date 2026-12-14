import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import FounderProfile from "@/models/FounderProfile";
import FounderPitch from "@/models/FounderPitch";
import User from "@/models/User";
import { isHiddenByStealth, scoreFounderCompatibility } from "@/lib/founderMatching";

/**
 * GET /api/founders/discover
 * Vertical-scoped founder matching sorted by deterministic Co-Founder Compatibility Score.
 * Works seamlessly for both NextAuth web sessions and Flutter Bearer JWT sessions.
 */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const { searchParams } = new URL(req.url);
    const vertical = (searchParams.get("vertical") || "").trim();
    const role = (searchParams.get("role") || "").trim();
    const stage = (searchParams.get("stage") || "").trim();
    const commitment = (searchParams.get("commitment") || "").trim();
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    await dbConnect();

    const viewer = await FounderProfile.findOne({ userId: session.id }).lean<{
      archetype: string;
      lookingForRoles: string[];
      primaryVertical: string;
      secondaryVerticals?: string[];
      subDomainTags?: string[];
      commitment: string;
      equityRange?: string;
      stage: string;
      city: string;
      remoteOk?: boolean;
    }>();

    const filter: Record<string, unknown> = {
      isListed: true,
      userId: { $ne: session.id },
    };
    if (vertical && vertical !== "All") {
      filter.$or = [{ primaryVertical: vertical }, { secondaryVerticals: vertical }];
    }
    if (role) filter.archetype = role;
    if (stage) filter.stage = stage;
    if (commitment) filter.commitment = commitment;

    const [candidates, pitches] = await Promise.all([
      FounderProfile.find(filter).limit(80).lean(),
      FounderPitch.find({
        $or: [{ fromUserId: session.id }, { toUserId: session.id }],
      }).lean(),
    ]);

    const candidateUserIds = candidates.map((c) => c.userId);
    const userRecords = await User.find({ _id: { $in: candidateUserIds } })
      .select("role")
      .lean<Array<{ _id: unknown; role?: string }>>();
    const roleByUser = new Map(userRecords.map((u) => [String(u._id), u.role || "user"]));

    const pitchByOther = new Map<string, { status: string; direction: "sent" | "received" }>();
    for (const p of pitches) {
      const from = String(p.fromUserId);
      const to = String(p.toUserId);
      if (from === session.id) {
        pitchByOther.set(to, { status: String(p.status), direction: "sent" });
      } else {
        pitchByOther.set(from, { status: String(p.status), direction: "received" });
      }
    }

    const fallbackViewer = viewer ?? {
      archetype: "Technical / CTO",
      lookingForRoles: ["GTM / Sales / Growth"],
      primaryVertical: vertical && vertical !== "All" ? vertical : "FinTech",
      secondaryVerticals: [],
      subDomainTags: [],
      commitment: "Full-time Now",
      equityRange: "Equal 50/50",
      stage: "Validating Problem",
      city: "Bengaluru",
      remoteOk: true,
    };

    const ranked = candidates
      .filter((c) => !isHiddenByStealth(session.email, c.stealthDomains))
      .filter((c) => {
        if (!q) return true;
        const hay = [
          c.fullName,
          c.headline,
          c.startupName,
          c.thesis,
          c.primaryVertical,
          c.city,
          ...(c.subDomainTags || []),
          ...(c.skills || []),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .map((c) => {
        const compatibility = scoreFounderCompatibility(fallbackViewer, {
          archetype: c.archetype,
          lookingForRoles: c.lookingForRoles || [],
          primaryVertical: c.primaryVertical,
          secondaryVerticals: c.secondaryVerticals || [],
          subDomainTags: c.subDomainTags || [],
          commitment: c.commitment,
          equityRange: c.equityRange,
          stage: c.stage,
          city: c.city,
          remoteOk: c.remoteOk,
        });
        const pitchState = pitchByOther.get(String(c.userId)) || null;
        return {
          ...c,
          stealthDomains: undefined,
          platformRole: roleByUser.get(String(c.userId)) || "user",
          compatibility,
          pitchState,
        };
      })
      .sort((a, b) => b.compatibility.total - a.compatibility.total);

    return NextResponse.json({
      total: ranked.length,
      capabilities: session.capabilities,
      founders: ranked,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}
