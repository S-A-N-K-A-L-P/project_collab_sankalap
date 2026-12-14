import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import { canPerformModerationAction, normalizeAppRole } from "@/lib/founderRbac";
import { ROLES } from "@/lib/roles";
import FounderProfile from "@/models/FounderProfile";
import FounderPitch from "@/models/FounderPitch";
import User from "@/models/User";
import { repairAndBackfillAllFounderProfiles } from "@/lib/founderBackfill";

interface LeanProfileMod {
  _id: unknown;
  userId: unknown;
  handle: string;
  fullName: string;
  headline?: string;
  primaryVertical: string;
  archetype: string;
  stage?: string;
  city?: string;
  isListed: boolean;
  dossierViews?: number;
  verifiedSources?: {
    github?: boolean;
    linkedin?: boolean;
    workEmail?: boolean;
    sankalpVerified?: boolean;
  };
  tractionCards?: unknown[];
}

/**
 * GET /api/founders/moderation
 * Strictly role-gated Trust & Governance queue for:
 * - sankalp_associate (verify founder proof badges)
 * - platform_moderator (+ delist/restore abusive listings)
 * - master_admin (+ assign platform roles)
 */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    if (!session.capabilities.hasTrustConsole) {
      return NextResponse.json(
        { message: "Forbidden: Trust & Governance access requires Associate, Moderator, or Admin role." },
        { status: 403 }
      );
    }

    await dbConnect();
    await repairAndBackfillAllFounderProfiles();

    const [profiles, pitchCount, totalUsers] = await Promise.all([
      FounderProfile.find({})
        .sort({ updatedAt: -1 })
        .limit(200)
        .select("-stealthDomains")
        .lean<LeanProfileMod[]>(),
      FounderPitch.countDocuments({}),
      User.countDocuments({}),
    ]);

    const userIds = profiles.map((p) => p.userId);
    const users = await User.find({ _id: { $in: userIds } })
      .select("email role isPro")
      .lean<Array<{ _id: unknown; email?: string; role?: string; isPro?: boolean }>>();
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const rows = profiles.map((p) => {
      const u = userMap.get(String(p.userId));
      return {
        profileId: String(p._id),
        userId: String(p.userId),
        handle: p.handle,
        fullName: p.fullName,
        headline: p.headline || "",
        primaryVertical: p.primaryVertical,
        archetype: p.archetype,
        stage: p.stage || "Validating Problem",
        city: p.city || "Bengaluru",
        isListed: p.isListed !== false,
        dossierViews: p.dossierViews ?? 0,
        tractionCount: p.tractionCards?.length ?? 0,
        verifiedSources: {
          github: Boolean(p.verifiedSources?.github),
          linkedin: Boolean(p.verifiedSources?.linkedin),
          workEmail: Boolean(p.verifiedSources?.workEmail),
          sankalpVerified: Boolean(p.verifiedSources?.sankalpVerified),
        },
        email: u?.email || "",
        role: normalizeAppRole(u?.role),
        isPro: Boolean(u?.isPro),
      };
    });

    return NextResponse.json({
      capabilities: session.capabilities,
      summary: {
        totalFounders: rows.length,
        totalUsers,
        unmigratedUsers: Math.max(0, totalUsers - rows.length),
        verifiedFounders: rows.filter((r) => r.verifiedSources.sankalpVerified).length,
        delistedFounders: rows.filter((r) => !r.isListed).length,
        totalPitches: pitchCount,
      },
      founders: rows,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/**
 * PATCH /api/founders/moderation
 * Granular RBAC actions:
 * - action="verify"     -> sankalp_associate, platform_moderator, master_admin
 * - action="visibility" -> platform_moderator, master_admin
 * - action="role"       -> master_admin ONLY
 */
export async function PATCH(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const action = String(body.action ?? "") as "verify" | "visibility" | "role";
    const targetUserId = String(body.targetUserId ?? "").trim();

    if (!targetUserId || !["verify", "visibility", "role"].includes(action)) {
      return NextResponse.json(
        { message: "Valid targetUserId and action (verify | visibility | role) are required." },
        { status: 400 }
      );
    }

    if (!canPerformModerationAction(session.role, action)) {
      return NextResponse.json(
        { message: `Forbidden: your role (${session.capabilities.roleLabel}) cannot perform '${action}'.` },
        { status: 403 }
      );
    }

    await dbConnect();

    if (action === "verify") {
      const profile = await FounderProfile.findOne({ userId: targetUserId });
      if (!profile) {
        return NextResponse.json({ message: "Founder dossier not found." }, { status: 404 });
      }
      const nextVal =
        typeof body.sankalpVerified === "boolean"
          ? body.sankalpVerified
          : !profile.verifiedSources?.sankalpVerified;
      profile.set("verifiedSources.sankalpVerified", nextVal);
      if (typeof body.workEmail === "boolean") {
        profile.set("verifiedSources.workEmail", body.workEmail);
      }
      await profile.save();
      return NextResponse.json({ ok: true, sankalpVerified: nextVal });
    }

    if (action === "visibility") {
      const profile = await FounderProfile.findOne({ userId: targetUserId });
      if (!profile) {
        return NextResponse.json({ message: "Founder dossier not found." }, { status: 404 });
      }
      const nextListed = typeof body.isListed === "boolean" ? body.isListed : !profile.isListed;
      profile.isListed = nextListed;
      await profile.save();
      return NextResponse.json({ ok: true, isListed: nextListed });
    }

    // action === "role" (master_admin only)
    const nextRole = String(body.role ?? "").trim();
    if (!ROLES.includes(nextRole as (typeof ROLES)[number])) {
      return NextResponse.json({ message: "Invalid platform role." }, { status: 400 });
    }
    if (targetUserId === session.id && nextRole !== "master_admin") {
      return NextResponse.json(
        { message: "Master admin cannot self-demote from the moderation console." },
        { status: 400 }
      );
    }
    const updatedUser = await User.findByIdAndUpdate(
      targetUserId,
      { $set: { role: nextRole } },
      { new: true }
    ).select("role");
    if (!updatedUser) {
      return NextResponse.json({ message: "Target user not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, role: updatedUser.role });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Moderation update failed";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 400 }
    );
  }
}

/**
 * POST /api/founders/moderation
 * Force-runs full idempotent data repair & backfill across all S.A.N.K.A.L.P. users,
 * hydrating missing FounderProfile records, cleaning noisy auto-imported proof blocks,
 * repairing missing handles/education/skills, and attaching verified Projects & Proposals.
 */
export async function POST(req: Request) {
  try {
    const session = await requireFounderSession(req);
    if (!session.capabilities.hasTrustConsole) {
      return NextResponse.json(
        { message: "Forbidden: Data repair requires Associate, Moderator, or Admin role." },
        { status: 403 }
      );
    }

    const report = await repairAndBackfillAllFounderProfiles({ force: true });
    return NextResponse.json({ ok: true, report });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Data repair failed";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 500 }
    );
  }
}
