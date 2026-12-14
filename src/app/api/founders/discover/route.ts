import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import FounderProfile, { FOUNDER_VERTICALS } from "@/models/FounderProfile";
import FounderPitch from "@/models/FounderPitch";
import User from "@/models/User";
import { isHiddenByStealth, scoreFounderCompatibility } from "@/lib/founderMatching";
import { SAMPLE_FOUNDER_PROFILES } from "@/lib/founderSampleProfiles";

function inferVerticalFromTech(tech = "", bio = "", skills: string[] = []): string {
  const hay = `${tech} ${bio} ${skills.join(" ")}`.toLowerCase();
  if (/(fintech|upi|pay|credit|bank|ledger|finance)/.test(hay)) return "FinTech";
  if (/(edtech|learn|student|course|tutor|school)/.test(hay)) return "EdTech";
  if (/(health|clinic|med|doctor|patient|bio)/.test(hay)) return "HealthTech";
  if (/(agri|farm|crop|soil|mandi)/.test(hay)) return "AgriTech";
  if (/(climate|solar|ev|energy|carbon|green)/.test(hay)) return "Climate & EV";
  if (/(logistics|fleet|supply|delivery|freight)/.test(hay)) return "Logistics";
  if (/(d2c|commerce|retail|consumer|shop)/.test(hay)) return "Consumer & D2C";
  if (FOUNDER_VERTICALS.includes(tech as (typeof FOUNDER_VERTICALS)[number])) return tech;
  return "AI & SaaS";
}

interface LeanFounderCandidate {
  _id?: unknown;
  userId: unknown;
  handle: string;
  fullName: string;
  headline?: string;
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
    id: string;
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
 * Surfaces:
 * 1. Real FounderProfile dossiers (ranked first)
 * 2. Active S.A.N.K.A.L.P. community builders from `User` who haven't opened Founder Network yet
 * 3. Clearly labeled Sample Profiles fallback when a room has fewer than 3 live builders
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

    const [candidates, pitches, allListedUserIds] = await Promise.all([
      FounderProfile.find(filter).limit(60).lean<LeanFounderCandidate[]>(),
      FounderPitch.find({
        $or: [{ fromUserId: session.id }, { toUserId: session.id }],
      }).lean<LeanPitchLite[]>(),
      FounderProfile.find({}).select("userId").lean<Array<{ userId: unknown }>>(),
    ]);

    const existingProfileUserIds = new Set(allListedUserIds.map((x) => String(x.userId)));
    existingProfileUserIds.add(session.id);

    // Also pull active S.A.N.K.A.L.P. community builders so live members are discoverable immediately
    const communityUsers = await User.find({
      _id: { $nin: Array.from(existingProfileUserIds) },
    })
      .sort({ reputation: -1, updatedAt: -1 })
      .limit(24)
      .select("name email handle location bio skills github techStackPreference role reputation")
      .lean<
        Array<{
          _id: unknown;
          name?: string;
          handle?: string;
          location?: string;
          bio?: string;
          skills?: string[];
          github?: string;
          techStackPreference?: string;
          role?: string;
          reputation?: number;
        }>
      >();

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

    const rankedLive = candidates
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
        });
        return {
          ...c,
          stealthDomains: undefined,
          platformRole: roleByUser.get(String(c.userId)) || "user",
          compatibility,
          pitchState: pitchByOther.get(String(c.userId)) || null,
          isSample: false,
          isCommunityBuilder: false,
        };
      });

    // Synthesize discoverable builder cards for real S.A.N.K.A.L.P. community members
    const rankedCommunity = communityUsers
      .filter((u) => Boolean(u.name && u.name.trim().length > 1))
      .map((u) => {
        const inferredVertical = inferVerticalFromTech(
          u.techStackPreference,
          u.bio,
          u.skills || []
        );
        const skills = u.skills && u.skills.length > 0
          ? u.skills.slice(0, 5)
          : u.techStackPreference
            ? [u.techStackPreference]
            : ["Engineering"];
        const synthetic = {
          userId: String(u._id),
          handle:
            u.handle ||
            (u.name || "builder").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20),
          fullName: u.name || "S.A.N.K.A.L.P. Builder",
          headline:
            (u.bio || "").trim() ||
            `S.A.N.K.A.L.P. builder · ${u.techStackPreference || "Applied Engineering"}`,
          city: (u.location || "").trim() || "India",
          remoteOk: true,
          archetype: "Technical / CTO",
          primaryVertical: inferredVertical,
          secondaryVerticals: [],
          startupName: "",
          thesis:
            (u.bio || "").trim() ||
            `Building applied ${inferredVertical} solutions inside the S.A.N.K.A.L.P. engineering community.`,
          stage: "Validating Problem",
          commitment: "Transitioning (30–90d)",
          lookingForRoles: ["GTM / Sales / Growth", "Product & Design"],
          lookingForNote: "Open to complementary co-founders & 7-day build sprints.",
          equityRange: "Equal 50/50",
          tractionCards: [
            {
              id: `comm-${String(u._id)}`,
              title: u.github
                ? "Active S.A.N.K.A.L.P. & GitHub Builder"
                : `S.A.N.K.A.L.P. Community Contributor`,
              metric:
                (u.reputation ?? 0) > 0
                  ? `${u.reputation} Rep · ${skills[0]}`
                  : skills.slice(0, 2).join(" · "),
              description: (u.bio || "").slice(0, 180),
              verified: u.role !== "user",
              source: "sankalp" as const,
            },
          ],
          experience: [],
          skills,
          linkedinUrl: "",
          githubUrl: u.github || "",
          websiteUrl: "",
          themeId: "alabaster",
          isListed: true,
          dossierViews: 0,
          verifiedSources: {
            github: Boolean(u.github),
            linkedin: false,
            workEmail: false,
            sankalpVerified: u.role !== "user",
          },
          platformRole: u.role || "user",
          isSample: false,
          isCommunityBuilder: true,
        };
        return synthetic;
      })
      .filter(matchesQuery)
      .map((c) => ({
        ...c,
        compatibility: scoreFounderCompatibility(fallbackViewer, {
          archetype: c.archetype,
          lookingForRoles: c.lookingForRoles,
          primaryVertical: c.primaryVertical,
          secondaryVerticals: c.secondaryVerticals,
          commitment: c.commitment,
          equityRange: c.equityRange,
          stage: c.stage,
          city: c.city,
          remoteOk: c.remoteOk,
        }),
        pitchState: pitchByOther.get(c.userId) || null,
      }));

    const combinedReal = [...rankedLive, ...rankedCommunity].sort(
      (a, b) => b.compatibility.total - a.compatibility.total
    );

    // Clearly marked sample profiles for previewing vertical rooms when sparse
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
        }),
        pitchState: null,
      }))
      .sort((a, b) => b.compatibility.total - a.compatibility.total);

    return NextResponse.json({
      total: combinedReal.length,
      capabilities: session.capabilities,
      founders: combinedReal,
      sampleFounders: sampleProfiles,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}
