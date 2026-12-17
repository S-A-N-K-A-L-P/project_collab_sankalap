import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import FounderProfile from "@/models/FounderProfile";
import FounderPitch from "@/models/FounderPitch";
import User from "@/models/User";
import { isHiddenByStealth, scoreFounderCompatibility } from "@/lib/founderMatching";
import { SAMPLE_FOUNDER_PROFILES } from "@/lib/founderSampleProfiles";
import { repairAndBackfillAllFounderProfiles } from "@/lib/founderBackfill";

interface LeanFounderCandidate {
  _id?: unknown;
  userId: unknown;
  handle: string;
  fullName: string;
  headline?: string;
  avatarUrl?: string;
  coverPhotoUrl?: string;
  galleryPhotos?: string[];
  city: string;
  remoteOk?: boolean;
  archetype: string;
  primaryVertical: string;
  secondaryVerticals?: string[];
  subDomainTags?: string[];
  startupName?: string;
  thesis?: string;
  stage: string;
  commitment: string;
  lookingForRoles?: string[];
  lookingForNote?: string;
  equityRange?: string;
  tractionCards?: Array<{
    id: string;
    title: string;
    metric?: string;
    description?: string;
    url?: string;
    verified?: boolean;
    source?: string;
  }>;
  experience?: Array<{
    id?: string;
    role: string;
    company: string;
    period?: string;
    highlight?: string;
  }>;
  skills?: string[];
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
  themeId?: string;
  stealthDomains?: string[];
  isListed?: boolean;
  dossierViews?: number;
  verifiedSources?: {
    github?: boolean;
    linkedin?: boolean;
    workEmail?: boolean;
    sankalpVerified?: boolean;
  };
}

interface LeanPitchLite {
  fromUserId: unknown;
  toUserId: unknown;
  status: string;
}

/**
 * GET /api/founders/discover
 * Vertical-scoped founder matching sorted by deterministic Co-Founder Compatibility Score.
 * Automatically backfills & repairs real FounderProfile records for all existing
 * S.A.N.K.A.L.P. users so every member appears with persisted dossiers and real proof-of-work,
 * while returning curated SAMPLE_FOUNDER_PROFILES for sparse/empty vertical rooms.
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

    // Permanently backfill & repair any missing or incomplete S.A.N.K.A.L.P. member profiles
    const syncReport = await repairAndBackfillAllFounderProfiles();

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
      tractionCards?: Array<{ title?: string; metric?: string; verified?: boolean }>;
      experience?: Array<{ role?: string; company?: string }>;
      verifiedSources?: {
        github?: boolean;
        linkedin?: boolean;
        workEmail?: boolean;
        sankalpVerified?: boolean;
      };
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
      FounderProfile.find(filter).limit(150).lean<LeanFounderCandidate[]>(),
      FounderPitch.find({
        $or: [{ fromUserId: session.id }, { toUserId: session.id }],
      }).lean<LeanPitchLite[]>(),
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
      primaryVertical: vertical && vertical !== "All" ? vertical : "AI & SaaS",
      secondaryVerticals: [],
      subDomainTags: [],
      commitment: "Full-time Now",
      equityRange: "Equal 50/50",
      stage: "Validating Problem",
      city: "Bengaluru",
      remoteOk: true,
    };

    const matchesQuery = (c: {
      fullName?: string;
      headline?: string;
      startupName?: string;
      thesis?: string;
      primaryVertical?: string;
      secondaryVerticals?: string[];
      archetype?: string;
      stage?: string;
      commitment?: string;
      city?: string;
      subDomainTags?: string[];
      skills?: string[];
    }) => {
      if (vertical && vertical !== "All") {
        const hasV =
          c.primaryVertical === vertical || (c.secondaryVerticals || []).includes(vertical);
        if (!hasV) return false;
      }
      if (role && c.archetype !== role) return false;
      if (stage && c.stage !== stage) return false;
      if (commitment && c.commitment !== commitment) return false;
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
    };

    const rankedFounders = candidates
      .filter((c) => !isHiddenByStealth(session.email, c.stealthDomains))
      .filter(matchesQuery)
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
          tractionCards: c.tractionCards || [],
          experience: c.experience || [],
          verifiedSources: c.verifiedSources,
        });
        return {
          ...c,
          userId: String(c.userId),
          stealthDomains: undefined,
          platformRole: roleByUser.get(String(c.userId)) || "user",
          compatibility,
          pitchState: pitchByOther.get(String(c.userId)) || null,
          isSample: false,
          isCommunityBuilder: (c.dossierViews ?? 0) === 0,
        };
      })
      .sort((a, b) => b.compatibility.total - a.compatibility.total);

    // Cleanly curated SAMPLE PROFILES fallback across all 8 verticals for sparse/empty rooms
    const sampleProfiles = SAMPLE_FOUNDER_PROFILES.filter(matchesQuery)
      .map((s) => ({
        ...s,
        compatibility: scoreFounderCompatibility(fallbackViewer, {
          archetype: s.archetype,
          lookingForRoles: s.lookingForRoles,
          primaryVertical: s.primaryVertical,
          secondaryVerticals: s.secondaryVerticals,
          commitment: s.commitment,
          equityRange: s.equityRange,
          stage: s.stage,
          city: s.city,
          remoteOk: s.remoteOk,
          tractionCards: s.tractionCards,
          experience: s.experience,
          verifiedSources: s.verifiedSources,
        }),
        pitchState: null,
      }))
      .sort((a, b) => b.compatibility.total - a.compatibility.total);

    return NextResponse.json({
      total: rankedFounders.length,
      capabilities: session.capabilities,
      founders: rankedFounders,
      sampleFounders: sampleProfiles,
      syncSummary: {
        createdCount: syncReport.createdCount,
        repairedCount: syncReport.repairedCount,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}
