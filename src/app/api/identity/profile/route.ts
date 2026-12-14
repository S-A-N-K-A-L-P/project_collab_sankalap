import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import User from "@/models/User";
import UserProfile from "@/models/UserProfile";
import IdentityCard from "@/models/IdentityCard";
import Portfolio from "@/models/Portfolio";
import FounderProfile from "@/models/FounderProfile";
import Project from "@/models/Project";
import EvidenceVerification from "@/models/EvidenceVerification";
import { CARD_TYPES, PORTFOLIO_VISIBILITIES, type CardType, type PortfolioVisibility } from "@/lib/workspaceRbac";
import { recordAuditEvent, resolvePortfolioVisibility } from "@/lib/workspaceAuthz";
import { defaultSections } from "@/components/portfolio/sections";
import { snapshotPublishable } from "@/components/portfolio/publish";

interface LeanUserLite {
  _id: unknown;
  name?: string;
  email?: string;
  handle?: string;
  avatar?: string;
  bio?: string;
  location?: string;
  skills?: string[];
  github?: string;
  universityName?: string;
}

async function ensureUnifiedProfile(userId: string) {
  let profile = await UserProfile.findOne({ userId });
  if (profile) return profile;

  const [user, founder, pf, projects] = await Promise.all([
    User.findById(userId)
      .select("name email handle avatar bio location skills github universityName")
      .lean<LeanUserLite | null>(),
    FounderProfile.findOne({ userId }).lean<Record<string, unknown> | null>(),
    Portfolio.findOne({ userId }).lean<Record<string, unknown> | null>(),
    Project.find({ $or: [{ lead: userId }, { members: userId }] })
      .select("_id")
      .limit(12)
      .lean<Array<{ _id: unknown }>>(),
  ]);

  if (!user) throw new Error("User account not found");

  profile = await UserProfile.create({
    userId,
    displayName: (founder?.fullName as string) || user.name || "Builder",
    headline: (pf?.headline as string) || (founder?.headline as string) || "",
    bio: (pf?.aboutLong as string) || user.bio || (founder?.thesis as string) || "",
    location: user.location || (founder?.city as string) || "",
    avatarUrl: user.avatar || (founder?.avatarUrl as string) || "",
    skills:
      (user.skills?.length ? user.skills : (founder?.skills as string[] | undefined)) ?? [],
    experience: Array.isArray(founder?.experience) ? founder.experience : [],
    education: Array.isArray(founder?.education)
      ? founder.education
      : user.universityName
        ? [{ institution: user.universityName, degree: "S.A.N.K.A.L.P. Member", year: "" }]
        : [],
    links: {
      github: user.github || (founder?.githubUrl as string) || "",
      linkedin: (founder?.linkedinUrl as string) || "",
      website: (founder?.websiteUrl as string) || "",
      twitter: "",
    },
    projectRefs: projects.map((p) => p._id),
  });

  return profile;
}

/**
 * GET /api/identity/profile
 * Returns the user's single shared UserProfile, all 4 optional IdentityCards,
 * personal Portfolio draft/visibility state, stored Project references, and Verifications.
 */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    await dbConnect();

    const [profile, existingCards, portfolio, user, projects, verifications, founderProfile] =
      await Promise.all([
        ensureUnifiedProfile(session.id),
        IdentityCard.find({ userId: session.id }).lean<Array<Record<string, unknown>>>(),
        Portfolio.findOne({ userId: session.id }).lean<Record<string, unknown> | null>(),
        User.findById(session.id).select("handle email name").lean<LeanUserLite | null>(),
        Project.find({ $or: [{ lead: session.id }, { members: session.id }] })
          .select("title description status version liveUrl githubRepo techStack")
          .sort({ updatedAt: -1 })
          .lean<Array<Record<string, unknown>>>(),
        EvidenceVerification.find({ subjectUserId: session.id })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean<Array<Record<string, unknown>>>(),
        FounderProfile.findOne({ userId: session.id })
          .select("primaryVertical archetype stage commitment thesis lookingForRoles equityRange startupName isListed")
          .lean<Record<string, unknown> | null>(),
      ]);

    const cardByType = new Map<string, Record<string, unknown>>();
    for (const c of existingCards) {
      cardByType.set(String(c.cardType), c);
    }

    const cards = Object.fromEntries(
      CARD_TYPES.map((ct) => {
        const found = cardByType.get(ct);
        if (found) return [ct, found];
        // Pre-seed default inactive card state (Founder card mirrors existing FounderProfile if present)
        return [
          ct,
          {
            cardType: ct,
            isActive: ct === "builder" || (ct === "founder" && Boolean(founderProfile)),
            discoverable: ct === "founder" ? Boolean(founderProfile?.isListed) : false,
            selectedProjectIds: [],
            builderData: {
              availability: "Open to projects",
              workSamplesNote: "",
              preferredEngagements: [],
            },
            founderData: {
              ventureName: String(founderProfile?.startupName ?? ""),
              primaryVertical: String(founderProfile?.primaryVertical ?? "AI & SaaS"),
              archetype: String(founderProfile?.archetype ?? "Technical / CTO"),
              stage: String(founderProfile?.stage ?? "Validating Problem"),
              commitment: String(founderProfile?.commitment ?? "Full-time Now"),
              thesis: String(founderProfile?.thesis ?? ""),
              lookingForRoles: Array.isArray(founderProfile?.lookingForRoles)
                ? founderProfile.lookingForRoles
                : ["GTM / Sales / Growth"],
              equityRange: String(founderProfile?.equityRange ?? "Equal 50/50"),
            },
            candidateData: {
              desiredRoles: [],
              preferredLocations: [],
              remoteOk: true,
              availability: "30 days",
              privateResumeUrl: "",
              salaryExpectation: "",
              noticePeriod: "",
            },
            mentorData: {
              expertiseAreas: [],
              mentoringAvailability: "2 hrs / week",
              sessionFormat: "1:1 Office Hours",
            },
          },
        ];
      })
    );

    const visibility = portfolio
      ? resolvePortfolioVisibility(portfolio as { visibility?: string; isPublished?: boolean })
      : "private";

    return NextResponse.json({
      profile: JSON.parse(JSON.stringify(profile)),
      cards: JSON.parse(JSON.stringify(cards)),
      portfolio: {
        exists: Boolean(portfolio),
        handle: user?.handle || "",
        visibility,
        isPublished: visibility !== "private",
        lastPublishedAt: portfolio?.lastPublishedAt ?? null,
        views: portfolio?.views ?? 0,
      },
      projects: JSON.parse(JSON.stringify(projects)),
      verifications: JSON.parse(JSON.stringify(verifications)),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/**
 * PUT /api/identity/profile
 * Updates:
 * - Shared UserProfile (maintained once, synced cleanly to User)
 * - Optional IdentityCards (decoupled from RBAC — activating a Founder card NEVER grants workspace admin)
 * - Optional personal Portfolio visibility (`private | unlisted | public | restricted`)
 */
export async function PUT(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    await dbConnect();

    const profile = await ensureUnifiedProfile(session.id);

    // 1. Update shared profile fields
    if (body.profile && typeof body.profile === "object") {
      const p = body.profile as Record<string, unknown>;
      const fields = [
        "displayName",
        "headline",
        "bio",
        "location",
        "avatarUrl",
        "skills",
        "experience",
        "education",
        "links",
        "projectRefs",
        "contactPrivate",
      ] as const;
      for (const f of fields) {
        if (f in p) profile.set(f, p[f]);
      }
      await profile.save();

      // Keep core User record synced as single source of truth
      await User.findByIdAndUpdate(session.id, {
        $set: {
          name: profile.displayName,
          bio: profile.bio,
          location: profile.location,
          avatar: profile.avatarUrl,
          skills: profile.skills,
          github: profile.links?.github || "",
        },
      });
    }

    // 2. Update optional IdentityCard (strictly decoupled from workspace RBAC)
    if (body.card && typeof body.card === "object") {
      const c = body.card as Record<string, unknown>;
      const cardType = String(c.cardType ?? "") as CardType;
      if (!CARD_TYPES.includes(cardType)) {
        return NextResponse.json({ message: "Invalid cardType." }, { status: 400 });
      }

      const update: Record<string, unknown> = {
        isActive: Boolean(c.isActive),
        discoverable: Boolean(c.isActive) && Boolean(c.discoverable),
      };
      if (Array.isArray(c.selectedProjectIds)) {
        update.selectedProjectIds = c.selectedProjectIds;
      }
      if (cardType === "builder" && c.builderData) update.builderData = c.builderData;
      if (cardType === "founder" && c.founderData) update.founderData = c.founderData;
      if (cardType === "candidate" && c.candidateData) update.candidateData = c.candidateData;
      if (cardType === "mentor" && c.mentorData) update.mentorData = c.mentorData;

      const savedCard = await IdentityCard.findOneAndUpdate(
        { userId: session.id, cardType },
        { $set: update },
        { upsert: true, new: true }
      );

      // Sync opt-in Founder discovery state with FounderProfile (strictly discovery, never RBAC)
      if (cardType === "founder") {
        const fd = (c.founderData as Record<string, unknown>) || {};
        await FounderProfile.findOneAndUpdate(
          { userId: session.id },
          {
            $set: {
              fullName: profile.displayName,
              headline: profile.headline || undefined,
              city: profile.location || "India",
              skills: profile.skills || [],
              startupName: String(fd.ventureName ?? ""),
              primaryVertical: String(fd.primaryVertical ?? "AI & SaaS"),
              archetype: String(fd.archetype ?? "Technical / CTO"),
              stage: String(fd.stage ?? "Validating Problem"),
              commitment: String(fd.commitment ?? "Full-time Now"),
              thesis: String(fd.thesis ?? profile.bio ?? ""),
              lookingForRoles: Array.isArray(fd.lookingForRoles)
                ? fd.lookingForRoles
                : ["GTM / Sales / Growth"],
              equityRange: String(fd.equityRange ?? "Equal 50/50"),
              isListed: Boolean(savedCard.isActive && savedCard.discoverable),
            },
          }
        );
      }

      await recordAuditEvent({
        workspaceType: "account",
        actorUserId: session.id,
        action: `card:updated:${cardType}`,
        resourceType: "identity_card",
        resourceId: String(savedCard._id),
        metadata: {
          isActive: savedCard.isActive,
          discoverable: savedCard.discoverable,
        },
      });
    }

    // 3. Explicit portfolio visibility / publication control (never exposes private fields)
    if (body.portfolioVisibility) {
      const vis = String(body.portfolioVisibility) as PortfolioVisibility;
      if (!PORTFOLIO_VISIBILITIES.includes(vis)) {
        return NextResponse.json({ message: "Invalid portfolio visibility." }, { status: 400 });
      }
      let pf = await Portfolio.findOne({ userId: session.id });
      if (!pf) {
        pf = new Portfolio({
          userId: session.id,
          headline: profile.headline,
          aboutLong: profile.bio,
          sections: defaultSections(),
        });
      }
      pf.visibility = vis;
      pf.isPublished = vis !== "private";
      if (vis !== "private" && !pf.published) {
        pf.published = snapshotPublishable(pf.toObject());
        pf.markModified("published");
        pf.lastPublishedAt = new Date();
      }
      await pf.save();

      await recordAuditEvent({
        workspaceType: "account",
        actorUserId: session.id,
        action: "portfolio:visibility_changed",
        resourceType: "portfolio",
        resourceId: String(pf._id),
        metadata: { visibility: vis },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 400 }
    );
  }
}
