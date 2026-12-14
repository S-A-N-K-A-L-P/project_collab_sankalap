/**
 * Pure deterministic Co-Founder Compatibility Engine (no DB imports).
 *
 * Weights (total 100):
 * - 35% Role Complementarity (mutual lookingForRoles <-> archetype fit)
 * - 30% Vertical & Sub-Domain Alignment (FinTech / EdTech / AI & SaaS / etc.)
 * - 20% Commitment & Equity Fit
 * - 15% Stage & Geography Alignment
 */

export interface FounderMatchInput {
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
  stealthDomains?: string[];
}

export interface FounderCompatibilityBreakdown {
  total: number;
  roleFit: number;
  verticalFit: number;
  commitmentFit: number;
  stageGeoFit: number;
  summary: string;
}

const STAGE_ORDER = [
  "Exploring Ideas",
  "Validating Problem",
  "MVP Built",
  "Early Revenue",
  "Seed Backed",
];

const COMMITMENT_RANK: Record<string, number> = {
  "Full-time Now": 3,
  "Transitioning (30–90d)": 2,
  "Nights & Weekends": 1,
};

const norm = (s: string) => s.trim().toLowerCase();

/** Returns true if candidate is hiding from the viewer's email domain (Stealth Mode). */
export function isHiddenByStealth(viewerEmail: string, candidateStealthDomains?: string[]): boolean {
  if (!candidateStealthDomains?.length) return false;
  const domain = viewerEmail.split("@")[1]?.trim().toLowerCase();
  if (!domain) return false;
  return candidateStealthDomains.some((d) => norm(d) === domain);
}

export function scoreFounderCompatibility(
  viewer: FounderMatchInput,
  candidate: FounderMatchInput
): FounderCompatibilityBreakdown {
  // 1. Role Complementarity (0..35)
  const viewerWantsCandidate = viewer.lookingForRoles.map(norm).includes(norm(candidate.archetype));
  const candidateWantsViewer = candidate.lookingForRoles.map(norm).includes(norm(viewer.archetype));
  const differentArchetypes = norm(viewer.archetype) !== norm(candidate.archetype);

  let roleFit = 8;
  if (viewerWantsCandidate && candidateWantsViewer) roleFit = 35;
  else if (viewerWantsCandidate || candidateWantsViewer) roleFit = 25;
  else if (differentArchetypes) roleFit = 16;

  // 2. Vertical & Sub-Domain Alignment (0..30)
  const vAll = new Set([viewer.primaryVertical, ...(viewer.secondaryVerticals ?? [])].map(norm));
  const cAll = new Set([candidate.primaryVertical, ...(candidate.secondaryVerticals ?? [])].map(norm));
  let verticalFit = 5;
  if (norm(viewer.primaryVertical) === norm(candidate.primaryVertical)) {
    verticalFit = 24;
  } else if (vAll.has(norm(candidate.primaryVertical)) || cAll.has(norm(viewer.primaryVertical))) {
    verticalFit = 18;
  } else if ([...vAll].some((v) => cAll.has(v))) {
    verticalFit = 13;
  }

  const vTags = new Set((viewer.subDomainTags ?? []).map(norm));
  const sharedTags = (candidate.subDomainTags ?? []).filter((t) => vTags.has(norm(t)));
  verticalFit = Math.min(30, verticalFit + Math.min(6, sharedTags.length * 3));

  // 3. Commitment & Equity Fit (0..20)
  const cDiff = Math.abs((COMMITMENT_RANK[viewer.commitment] ?? 2) - (COMMITMENT_RANK[candidate.commitment] ?? 2));
  let commitmentFit = cDiff === 0 ? 14 : cDiff === 1 ? 10 : 5;
  if (viewer.equityRange && candidate.equityRange && norm(viewer.equityRange) === norm(candidate.equityRange)) {
    commitmentFit += 6;
  } else {
    commitmentFit += 3;
  }

  // 4. Stage & Geography Alignment (0..15)
  const vStage = STAGE_ORDER.findIndex((s) => norm(s) === norm(viewer.stage));
  const cStage = STAGE_ORDER.findIndex((s) => norm(s) === norm(candidate.stage));
  const stageDiff = vStage >= 0 && cStage >= 0 ? Math.abs(vStage - cStage) : 1;
  const stagePts = stageDiff === 0 ? 8 : stageDiff === 1 ? 6 : 3;

  const sameCity = Boolean(viewer.city && candidate.city && norm(viewer.city) === norm(candidate.city));
  const geoPts = sameCity ? 7 : viewer.remoteOk && candidate.remoteOk ? 5 : 2;
  const stageGeoFit = stagePts + geoPts;

  const total = Math.min(100, roleFit + verticalFit + commitmentFit + stageGeoFit);

  const reasons: string[] = [];
  if (viewerWantsCandidate && candidateWantsViewer) {
    reasons.push(`Mutual ${viewer.archetype} ↔ ${candidate.archetype} match`);
  } else if (viewerWantsCandidate) {
    reasons.push(`Matches the ${candidate.archetype} role you are seeking`);
  }
  if (norm(viewer.primaryVertical) === norm(candidate.primaryVertical)) {
    reasons.push(`Aligned in ${candidate.primaryVertical}`);
  }
  if (sameCity) {
    reasons.push(`Both based in ${candidate.city}`);
  }

  return {
    total,
    roleFit,
    verticalFit,
    commitmentFit,
    stageGeoFit,
    summary: reasons.join(" · ") || `Complementary builder in ${candidate.primaryVertical}`,
  };
}

export function computeProfileStrength(profile: {
  headline?: string;
  thesis?: string;
  tractionCards?: unknown[];
  experience?: unknown[];
  skills?: unknown[];
  lookingForRoles?: unknown[];
  linkedinUrl?: string;
  githubUrl?: string;
}): number {
  let score = 15; // base account
  if ((profile.headline ?? "").trim().length >= 8) score += 10;
  if ((profile.thesis ?? "").trim().length >= 25) score += 15;
  if ((profile.tractionCards?.length ?? 0) > 0) score += 20;
  if ((profile.experience?.length ?? 0) > 0) score += 15;
  if ((profile.skills?.length ?? 0) >= 3) score += 10;
  if ((profile.lookingForRoles?.length ?? 0) > 0) score += 5;
  if ((profile.linkedinUrl ?? "").trim() || (profile.githubUrl ?? "").trim()) score += 10;
  return Math.min(100, score);
}
