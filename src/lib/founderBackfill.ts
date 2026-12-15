import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import FounderProfile from "@/models/FounderProfile";
import Portfolio from "@/models/Portfolio";
import Project from "@/models/Project";
import Proposal from "@/models/Proposal";
import {
  allocateUniqueHandle,
  buildHydratedFounderDraft,
  computeProfileRepairPatch,
  type ExistingProfileSnapshot,
  type RawPortfolioRecord,
  type RawProjectRecord,
  type RawProposalRecord,
  type RawUserRecord,
} from "./founderBackfillHelpers";

export interface FounderRepairReport {
  totalUsers: number;
  existingProfiles: number;
  createdCount: number;
  repairedCount: number;
  skippedAlreadyHealthy: number;
  proofCardsAttached: number;
  handlesRepaired: number;
  verticalBreakdown: Record<string, number>;
  ranAt: string;
}

const AUTO_SYNC_TTL_MS = 5 * 60 * 1000;
let lastAutoSyncAt = 0;
let inFlightSync: Promise<FounderRepairReport> | null = null;

/**
 * Idempotently backfills missing FounderProfile documents for ALL existing
 * S.A.N.K.A.L.P. users and non-destructively repairs incomplete/corrupted
 * founder dossiers using real User, Portfolio, Project, and Proposal data.
 */
export async function repairAndBackfillAllFounderProfiles(options?: {
  force?: boolean;
}): Promise<FounderRepairReport> {
  if (inFlightSync) {
    return inFlightSync;
  }

  const run = async (): Promise<FounderRepairReport> => {
    await dbConnect();

    const [rawUsers, rawProfiles, rawPortfolios, rawProjects, rawProposals] = await Promise.all([
      User.find({})
        .select(
          "name email handle avatar location bio skills github universityName techStackPreference role reputation"
        )
        .lean<Array<Record<string, unknown>>>(),
      FounderProfile.find({})
        .select("-stealthDomains")
        .lean<Array<Record<string, unknown>>>(),
      Portfolio.find({})
        .select("userId headline tagline aboutLong experience links")
        .lean<Array<Record<string, unknown>>>(),
      Project.find({})
        .sort({ updatedAt: -1 })
        .select("title description status progress version coverImage liveUrl githubRepo techStack tags lead members")
        .lean<Array<Record<string, unknown>>>(),
      Proposal.find({})
        .sort({ upvotes: -1, updatedAt: -1 })
        .select("title description problemStatement status stage upvotes techStack requiredSkills createdBy projectLead contributors")
        .lean<Array<Record<string, unknown>>>(),
    ]);

    const profileByUserId = new Map<string, Record<string, unknown>>();
    const takenHandles = new Set<string>();
    for (const p of rawProfiles) {
      profileByUserId.set(String(p.userId), p);
      if (typeof p.handle === "string" && p.handle.trim()) {
        takenHandles.add(p.handle.trim().toLowerCase());
      }
    }

    const portfolioByUserId = new Map<string, RawPortfolioRecord>();
    for (const pf of rawPortfolios) {
      const uid = String(pf.userId);
      portfolioByUserId.set(uid, {
        userId: uid,
        headline: String(pf.headline ?? ""),
        tagline: String(pf.tagline ?? ""),
        aboutLong: String(pf.aboutLong ?? ""),
        experience: Array.isArray(pf.experience) ? (pf.experience as RawPortfolioRecord["experience"]) : [],
        links: Array.isArray(pf.links) ? (pf.links as RawPortfolioRecord["links"]) : [],
      });
    }

    const projectsByUserId = new Map<string, RawProjectRecord[]>();
    for (const proj of rawProjects) {
      const rec: RawProjectRecord = {
        _id: String(proj._id),
        title: String(proj.title ?? ""),
        description: String(proj.description ?? ""),
        status: String(proj.status ?? ""),
        progress: typeof proj.progress === "number" ? proj.progress : 0,
        version: String(proj.version ?? ""),
        coverImage: String(proj.coverImage ?? ""),
        liveUrl: String(proj.liveUrl ?? ""),
        githubRepo: String(proj.githubRepo ?? ""),
        techStack: Array.isArray(proj.techStack) ? (proj.techStack as string[]) : [],
        tags: Array.isArray(proj.tags) ? (proj.tags as string[]) : [],
      };
      const owners = new Set<string>();
      if (proj.lead) owners.add(String(proj.lead));
      if (Array.isArray(proj.members)) {
        for (const m of proj.members) owners.add(String(m));
      }
      for (const uid of owners) {
        const list = projectsByUserId.get(uid) || [];
        list.push(rec);
        projectsByUserId.set(uid, list);
      }
    }

    const proposalsByUserId = new Map<string, RawProposalRecord[]>();
    for (const prop of rawProposals) {
      const rec: RawProposalRecord = {
        _id: String(prop._id),
        title: String(prop.title ?? ""),
        description: String(prop.description ?? ""),
        problemStatement: String(prop.problemStatement ?? ""),
        status: String(prop.status ?? ""),
        stage: String(prop.stage ?? ""),
        upvotes: typeof prop.upvotes === "number" ? prop.upvotes : 0,
        techStack: Array.isArray(prop.techStack) ? (prop.techStack as string[]) : [],
        requiredSkills: Array.isArray(prop.requiredSkills) ? (prop.requiredSkills as string[]) : [],
      };
      const owners = new Set<string>();
      if (prop.createdBy) owners.add(String(prop.createdBy));
      if (prop.projectLead) owners.add(String(prop.projectLead));
      if (Array.isArray(prop.contributors)) {
        for (const c of prop.contributors) owners.add(String(c));
      }
      for (const uid of owners) {
        const list = proposalsByUserId.get(uid) || [];
        list.push(rec);
        proposalsByUserId.set(uid, list);
      }
    }

    let createdCount = 0;
    let repairedCount = 0;
    let skippedAlreadyHealthy = 0;
    let proofCardsAttached = 0;
    let handlesRepaired = 0;
    const verticalBreakdown: Record<string, number> = {};

    const toInsert: Array<Record<string, unknown>> = [];
    const profileBulkOps: Array<{
      updateOne: { filter: Record<string, unknown>; update: Record<string, unknown> };
    }> = [];
    const userHandleOps: Array<{
      updateOne: { filter: Record<string, unknown>; update: Record<string, unknown> };
    }> = [];

    const takenUserHandles = new Set<string>();
    for (const u of rawUsers) {
      if (typeof u.handle === "string" && u.handle.trim()) {
        takenUserHandles.add(u.handle.trim().toLowerCase());
      }
    }

    for (const u of rawUsers) {
      const uid = String(u._id);
      const userRec: RawUserRecord = {
        _id: uid,
        name: typeof u.name === "string" ? u.name : "",
        email: typeof u.email === "string" ? u.email : "",
        handle: typeof u.handle === "string" ? u.handle : "",
        avatar: typeof u.avatar === "string" ? u.avatar : "",
        location: typeof u.location === "string" ? u.location : "",
        bio: typeof u.bio === "string" ? u.bio : "",
        skills: Array.isArray(u.skills) ? (u.skills as string[]) : [],
        github: typeof u.github === "string" ? u.github : "",
        universityName: typeof u.universityName === "string" ? u.universityName : "",
        techStackPreference: typeof u.techStackPreference === "string" ? u.techStackPreference : "",
        role: typeof u.role === "string" ? u.role : "user",
        reputation: typeof u.reputation === "number" ? u.reputation : 0,
      };

      const existing = profileByUserId.get(uid);
      const uniqueHandle =
        existing && typeof existing.handle === "string" && existing.handle.trim().length >= 3
          ? existing.handle.trim().toLowerCase()
          : allocateUniqueHandle(userRec.handle || userRec.name || "founder", takenHandles, uid);

      const draft = buildHydratedFounderDraft({
        user: userRec,
        portfolio: portfolioByUserId.get(uid) || null,
        projects: projectsByUserId.get(uid) || [],
        proposals: proposalsByUserId.get(uid) || [],
        uniqueHandle,
      });

      // Backfill User.handle safely when missing so /portfolio/[handle] & /founders/[handle] align
      if (!userRec.handle || userRec.handle.trim().length < 3) {
        if (!takenUserHandles.has(uniqueHandle)) {
          takenUserHandles.add(uniqueHandle);
          userHandleOps.push({
            updateOne: {
              filter: { _id: u._id, $or: [{ handle: { $exists: false } }, { handle: null }, { handle: "" }] },
              update: { $set: { handle: uniqueHandle } },
            },
          });
        }
      }

      if (!existing) {
        toInsert.push({
          ...draft,
          userId: u._id,
        });
        createdCount += 1;
        proofCardsAttached += draft.tractionCards.length;
        handlesRepaired += 1;
        verticalBreakdown[draft.primaryVertical] =
          (verticalBreakdown[draft.primaryVertical] || 0) + 1;
      } else {
        const snapshot = existing as unknown as ExistingProfileSnapshot;
        const { patch, addedProofCount, repairedHandle } = computeProfileRepairPatch(snapshot, draft);
        const finalVertical = String(patch.primaryVertical || snapshot.primaryVertical || draft.primaryVertical);
        verticalBreakdown[finalVertical] = (verticalBreakdown[finalVertical] || 0) + 1;

        if (Object.keys(patch).length > 0) {
          profileBulkOps.push({
            updateOne: {
              filter: { _id: existing._id },
              update: { $set: patch },
            },
          });
          repairedCount += 1;
          proofCardsAttached += addedProofCount;
          if (repairedHandle) handlesRepaired += 1;
        } else {
          skippedAlreadyHealthy += 1;
        }
      }
    }

    if (toInsert.length > 0) {
      try {
        await FounderProfile.insertMany(toInsert, { ordered: false });
      } catch {
        // ordered: false inserts all non-duplicate docs even if a concurrent request inserted one
      }
    }

    if (profileBulkOps.length > 0) {
      await FounderProfile.bulkWrite(profileBulkOps, { ordered: false });
    }

    if (userHandleOps.length > 0) {
      try {
        await User.bulkWrite(userHandleOps, { ordered: false });
      } catch {
        // Ignore rare sparse unique race on User.handle
      }
    }

    lastAutoSyncAt = Date.now();
    return {
      totalUsers: rawUsers.length,
      existingProfiles: rawProfiles.length,
      createdCount,
      repairedCount,
      skippedAlreadyHealthy,
      proofCardsAttached,
      handlesRepaired,
      verticalBreakdown,
      ranAt: new Date().toISOString(),
    };
  };

  if (options?.force) {
    inFlightSync = run().finally(() => {
      inFlightSync = null;
    });
    return inFlightSync;
  }

  // Fast path: skip if we already synced recently AND no new unmigrated users exist
  const now = Date.now();
  if (now - lastAutoSyncAt < AUTO_SYNC_TTL_MS) {
    await dbConnect();
    const [userCount, profileCount] = await Promise.all([
      User.countDocuments({}),
      FounderProfile.countDocuments({}),
    ]);
    if (profileCount >= userCount) {
      return {
        totalUsers: userCount,
        existingProfiles: profileCount,
        createdCount: 0,
        repairedCount: 0,
        skippedAlreadyHealthy: profileCount,
        proofCardsAttached: 0,
        handlesRepaired: 0,
        verticalBreakdown: {},
        ranAt: new Date(lastAutoSyncAt).toISOString(),
      };
    }
  }

  inFlightSync = run().finally(() => {
    inFlightSync = null;
  });
  return inFlightSync;
}

/**
 * Ensures a single specific User has a real, hydrated FounderProfile in MongoDB.
 * Useful on /api/founders/me and /api/founders/pitches.
 */
export async function ensureHydratedFounderProfileForUser(userId: string) {
  await dbConnect();
  const existing = await FounderProfile.findOne({ userId });
  if (existing) return existing;

  const [user, portfolio, projects, proposals, existingHandles] = await Promise.all([
    User.findById(userId)
      .select(
        "name email handle avatar location bio skills github universityName techStackPreference role reputation"
      )
      .lean<Record<string, unknown> | null>(),
    Portfolio.findOne({ userId })
      .select("userId headline tagline aboutLong experience links")
      .lean<Record<string, unknown> | null>(),
    Project.find({ $or: [{ lead: userId }, { members: userId }] })
      .sort({ updatedAt: -1 })
      .limit(5)
      .select("title description status progress version liveUrl githubRepo techStack tags")
      .lean<Array<Record<string, unknown>>>(),
    Proposal.find({
      $or: [{ createdBy: userId }, { projectLead: userId }, { contributors: userId }],
    })
      .sort({ upvotes: -1, updatedAt: -1 })
      .limit(5)
      .select("title description problemStatement status stage upvotes techStack requiredSkills")
      .lean<Array<Record<string, unknown>>>(),
    FounderProfile.find({}).select("handle").lean<Array<{ handle?: string }>>(),
  ]);

  if (!user) return null;

  const taken = new Set(
    existingHandles.map((h) => String(h.handle ?? "").toLowerCase()).filter(Boolean)
  );
  const userRec: RawUserRecord = {
    _id: String(user._id),
    name: typeof user.name === "string" ? user.name : "",
    email: typeof user.email === "string" ? user.email : "",
    handle: typeof user.handle === "string" ? user.handle : "",
    avatar: typeof user.avatar === "string" ? user.avatar : "",
    location: typeof user.location === "string" ? user.location : "",
    bio: typeof user.bio === "string" ? user.bio : "",
    skills: Array.isArray(user.skills) ? (user.skills as string[]) : [],
    github: typeof user.github === "string" ? user.github : "",
    universityName: typeof user.universityName === "string" ? user.universityName : "",
    techStackPreference:
      typeof user.techStackPreference === "string" ? user.techStackPreference : "",
    role: typeof user.role === "string" ? user.role : "user",
    reputation: typeof user.reputation === "number" ? user.reputation : 0,
  };

  const uniqueHandle = allocateUniqueHandle(
    userRec.handle || userRec.name || "founder",
    taken,
    userRec._id
  );
  const draft = buildHydratedFounderDraft({
    user: userRec,
    portfolio: portfolio
      ? {
          userId: userRec._id,
          headline: String(portfolio.headline ?? ""),
          tagline: String(portfolio.tagline ?? ""),
          aboutLong: String(portfolio.aboutLong ?? ""),
          experience: Array.isArray(portfolio.experience)
            ? (portfolio.experience as RawPortfolioRecord["experience"])
            : [],
          links: Array.isArray(portfolio.links)
            ? (portfolio.links as RawPortfolioRecord["links"])
            : [],
        }
      : null,
    projects: projects.map((p) => ({
      _id: String(p._id),
      title: String(p.title ?? ""),
      description: String(p.description ?? ""),
      status: String(p.status ?? ""),
      progress: typeof p.progress === "number" ? p.progress : 0,
      version: String(p.version ?? ""),
      liveUrl: String(p.liveUrl ?? ""),
      githubRepo: String(p.githubRepo ?? ""),
      techStack: Array.isArray(p.techStack) ? (p.techStack as string[]) : [],
      tags: Array.isArray(p.tags) ? (p.tags as string[]) : [],
    })),
    proposals: proposals.map((p) => ({
      _id: String(p._id),
      title: String(p.title ?? ""),
      description: String(p.description ?? ""),
      problemStatement: String(p.problemStatement ?? ""),
      status: String(p.status ?? ""),
      stage: String(p.stage ?? ""),
      upvotes: typeof p.upvotes === "number" ? p.upvotes : 0,
      techStack: Array.isArray(p.techStack) ? (p.techStack as string[]) : [],
      requiredSkills: Array.isArray(p.requiredSkills) ? (p.requiredSkills as string[]) : [],
    })),
    uniqueHandle,
  });

  return FounderProfile.create({
    ...draft,
    userId,
  });
}
