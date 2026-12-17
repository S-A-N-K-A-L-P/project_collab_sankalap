/**
 * Pure deterministic Co-Founder Business Compatibility & Venture Diligence Engine.
 *
 * Weighted Commercial Pillars (total 100):
 * - 35% Role & Execution Complementarity (mutual lookingForRoles <-> archetype fit)
 * - 30% Market, Vertical & ICP Alignment (FinTech / EdTech / AI & SaaS / sub-domains)
 * - 20% Commitment & Equity Philosophy Alignment
 * - 15% Stage Readiness & Operating Cadence (stage proximity + city/remote)
 *
 * Also computes transparent Data Confidence (`coveragePct`, `excludedFields`),
 * side-by-side Commercial Term Comparisons, Commercial Synergies, Risk/Friction
 * flags, tailored Business Diligence Prompts, and a 7-Day Trial Sprint scope.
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
  headline?: string;
  thesis?: string;
  skills?: string[];
  tractionCards?: Array<{ title?: string; metric?: string; verified?: boolean }>;
  experience?: Array<{ role?: string; company?: string }>;
  verifiedSources?: {
    github?: boolean;
    linkedin?: boolean;
    workEmail?: boolean;
    sankalpVerified?: boolean;
  };
}

export type TermStatus = "aligned" | "negotiable" | "gap" | "missing";

export interface TermComparisonItem {
  label: string;
  yours: string;
  theirs: string;
  status: TermStatus;
}

export interface DiligenceRiskItem {
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
}

export interface ExecutionMatrixSummary {
  viewerRole: string;
  candidateRole: string;
  isMutualComplementary: boolean;
  isRoleOverlap: boolean;
  sharedSubDomains: string[];
  candidateProofCount: number;
  candidateVerifiedProofCount: number;
  candidateExperienceCount: number;
  verifiedBadges: string[];
}

export interface FounderCompatibilityBreakdown {
  total: number;
  roleFit: number;
  verticalFit: number;
  commitmentFit: number;
  stageGeoFit: number;
  summary: string;
  coveragePct: number;
  comparedCount: number;
  totalComparable: number;
  confidenceLabel: "Decision-Ready" | "Moderate Confidence" | "Early Estimate";
  excludedFields: string[];
  synergies: string[];
  risks: DiligenceRiskItem[];
  termComparisons: TermComparisonItem[];
  diligencePrompts: string[];
  suggestedSprint: string;
  execution: ExecutionMatrixSummary;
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

function hasText(val?: string | null): boolean {
  return Boolean(val && val.trim().length > 0);
}

function hasAnyVerifiedSource(v?: FounderMatchInput["verifiedSources"]): boolean {
  return Boolean(v?.github || v?.linkedin || v?.workEmail || v?.sankalpVerified);
}

export function scoreFounderCompatibility(
  viewer: FounderMatchInput,
  candidate: FounderMatchInput
): FounderCompatibilityBreakdown {
  // 1. Role Complementarity (0..35)
  const viewerWantsCandidate = viewer.lookingForRoles.map(norm).includes(norm(candidate.archetype));
  const candidateWantsViewer = candidate.lookingForRoles.map(norm).includes(norm(viewer.archetype));
  const differentArchetypes = norm(viewer.archetype) !== norm(candidate.archetype);
  const isMutualComplementary = viewerWantsCandidate && candidateWantsViewer;
  const isRoleOverlap = !differentArchetypes && hasText(viewer.archetype) && hasText(candidate.archetype);

  let roleFit = 8;
  if (isMutualComplementary) roleFit = 35;
  else if (viewerWantsCandidate || candidateWantsViewer) roleFit = 25;
  else if (differentArchetypes) roleFit = 16;

  // 2. Vertical & Sub-Domain Alignment (0..30)
  const vAll = new Set([viewer.primaryVertical, ...(viewer.secondaryVerticals ?? [])].map(norm));
  const cAll = new Set([candidate.primaryVertical, ...(candidate.secondaryVerticals ?? [])].map(norm));
  const samePrimaryVertical =
    hasText(viewer.primaryVertical) &&
    hasText(candidate.primaryVertical) &&
    norm(viewer.primaryVertical) === norm(candidate.primaryVertical);

  let verticalFit = 5;
  if (samePrimaryVertical) {
    verticalFit = 24;
  } else if (vAll.has(norm(candidate.primaryVertical)) || cAll.has(norm(viewer.primaryVertical))) {
    verticalFit = 18;
  } else if ([...vAll].some((v) => v && cAll.has(v))) {
    verticalFit = 13;
  }

  const vTags = new Set((viewer.subDomainTags ?? []).map(norm));
  const sharedSubDomains = (candidate.subDomainTags ?? []).filter((t) => vTags.has(norm(t)));
  verticalFit = Math.min(30, verticalFit + Math.min(6, sharedSubDomains.length * 3));

  // 3. Commitment & Equity Fit (0..20)
  const cDiff = Math.abs((COMMITMENT_RANK[viewer.commitment] ?? 2) - (COMMITMENT_RANK[candidate.commitment] ?? 2));
  let commitmentFit = cDiff === 0 ? 14 : cDiff === 1 ? 10 : 5;
  const bothEquity = hasText(viewer.equityRange) && hasText(candidate.equityRange);
  const sameEquity = bothEquity && norm(viewer.equityRange!) === norm(candidate.equityRange!);
  if (sameEquity) {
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
  const bothRemoteOk = Boolean(viewer.remoteOk && candidate.remoteOk);
  const geoPts = sameCity ? 7 : bothRemoteOk ? 5 : 2;
  const stageGeoFit = stagePts + geoPts;

  const total = Math.min(100, roleFit + verticalFit + commitmentFit + stageGeoFit);

  // 5. Data Coverage & Confidence (10 comparable business diligence fields)
  const comparableChecks: Array<{ label: string; present: boolean }> = [
    { label: "Core founder roles", present: hasText(viewer.archetype) && hasText(candidate.archetype) },
    {
      label: "Target co-founder roles",
      present: viewer.lookingForRoles.length > 0 && candidate.lookingForRoles.length > 0,
    },
    { label: "Primary vertical", present: hasText(viewer.primaryVertical) && hasText(candidate.primaryVertical) },
    {
      label: "Sub-domain ICP tags",
      present: (viewer.subDomainTags?.length ?? 0) > 0 && (candidate.subDomainTags?.length ?? 0) > 0,
    },
    { label: "Time commitment", present: hasText(viewer.commitment) && hasText(candidate.commitment) },
    { label: "Equity philosophy", present: bothEquity },
    { label: "Venture stage", present: hasText(viewer.stage) && hasText(candidate.stage) },
    { label: "Operating base", present: hasText(viewer.city) && hasText(candidate.city) },
    {
      label: "Verified proof of work",
      present: (viewer.tractionCards?.length ?? 0) > 0 && (candidate.tractionCards?.length ?? 0) > 0,
    },
    {
      label: "Operating history & trust links",
      present:
        ((viewer.experience?.length ?? 0) > 0 || hasAnyVerifiedSource(viewer.verifiedSources)) &&
        ((candidate.experience?.length ?? 0) > 0 || hasAnyVerifiedSource(candidate.verifiedSources)),
    },
  ];

  const comparedCount = comparableChecks.filter((c) => c.present).length;
  const totalComparable = comparableChecks.length;
  const coveragePct = Math.round((comparedCount / totalComparable) * 100);
  const excludedFields = comparableChecks.filter((c) => !c.present).map((c) => c.label);
  const confidenceLabel: FounderCompatibilityBreakdown["confidenceLabel"] =
    coveragePct >= 75
      ? "Decision-Ready"
      : coveragePct >= 45
        ? "Moderate Confidence"
        : "Early Estimate";

  // 6. Side-by-side Commercial Term Sheet Comparison
  const roleStatus: TermStatus = isMutualComplementary
    ? "aligned"
    : viewerWantsCandidate || candidateWantsViewer || differentArchetypes
      ? "negotiable"
      : "gap";

  const commitmentStatus: TermStatus =
    !hasText(viewer.commitment) || !hasText(candidate.commitment)
      ? "missing"
      : cDiff === 0
        ? "aligned"
        : cDiff === 1
          ? "negotiable"
          : "gap";

  const equityStatus: TermStatus = !bothEquity
    ? "missing"
    : sameEquity
      ? "aligned"
      : "negotiable";

  const stageStatus: TermStatus =
    !hasText(viewer.stage) || !hasText(candidate.stage)
      ? "missing"
      : stageDiff === 0
        ? "aligned"
        : stageDiff === 1
          ? "negotiable"
          : "gap";

  const geoStatus: TermStatus =
    !hasText(viewer.city) || !hasText(candidate.city)
      ? "missing"
      : sameCity
        ? "aligned"
        : bothRemoteOk
          ? "negotiable"
          : "gap";

  const termComparisons: TermComparisonItem[] = [
    {
      label: "Role Structure",
      yours: viewer.archetype || "Not set",
      theirs: candidate.archetype || "Not set",
      status: roleStatus,
    },
    {
      label: "Time Commitment",
      yours: viewer.commitment || "Not disclosed",
      theirs: candidate.commitment || "Not disclosed",
      status: commitmentStatus,
    },
    {
      label: "Equity Philosophy",
      yours: viewer.equityRange || "Not disclosed",
      theirs: candidate.equityRange || "Not disclosed",
      status: equityStatus,
    },
    {
      label: "Venture Stage",
      yours: viewer.stage || "Not disclosed",
      theirs: candidate.stage || "Not disclosed",
      status: stageStatus,
    },
    {
      label: "Operating Base",
      yours: `${viewer.city || "Flexible"}${viewer.remoteOk ? " · Remote OK" : ""}`,
      theirs: `${candidate.city || "Flexible"}${candidate.remoteOk ? " · Remote OK" : ""}`,
      status: geoStatus,
    },
  ];

  // 7. Commercial Synergies
  const synergies: string[] = [];
  if (isMutualComplementary) {
    synergies.push(
      `Mutual execution balance: your ${viewer.archetype} focus pairs directly with their ${candidate.archetype} ownership.`
    );
  } else if (viewerWantsCandidate) {
    synergies.push(`Fills the ${candidate.archetype} gap you are actively recruiting for.`);
  } else if (differentArchetypes) {
    synergies.push(
      `Distinct functional lanes (${viewer.archetype} × ${candidate.archetype}) reduce decision overlap.`
    );
  }

  if (samePrimaryVertical) {
    synergies.push(
      sharedSubDomains.length > 0
        ? `Shared ${candidate.primaryVertical} thesis with overlapping ICP expertise (${sharedSubDomains.slice(0, 3).join(", ")}).`
        : `Aligned primary sector in ${candidate.primaryVertical} — shared customer discovery context.`
    );
  } else if (verticalFit >= 18) {
    synergies.push(
      `Cross-vertical bridge between ${viewer.primaryVertical} and ${candidate.primaryVertical} unlocks adjacent distribution.`
    );
  }

  if (cDiff === 0 && sameEquity) {
    synergies.push(
      `Commercial terms aligned upfront: both ${candidate.commitment} with ${candidate.equityRange} expectations.`
    );
  } else if (cDiff === 0) {
    synergies.push(`Matched commitment velocity (${candidate.commitment}) keeps execution cadence synced.`);
  }

  const candidateProofCount = candidate.tractionCards?.length ?? 0;
  const candidateVerifiedProofCount =
    candidate.tractionCards?.filter((t) => Boolean(t.verified)).length ?? 0;
  if (candidateProofCount > 0) {
    synergies.push(
      `Partner brings ${candidateProofCount} documented proof-of-work block${candidateProofCount > 1 ? "s" : ""}${candidateVerifiedProofCount > 0 ? ` (${candidateVerifiedProofCount} verified)` : ""}.`
    );
  } else if (sameCity) {
    synergies.push(`Co-located in ${candidate.city} for high-bandwidth customer interviews and whiteboarding.`);
  }

  // 8. Pre-Commitment Risk & Friction Flags
  const risks: DiligenceRiskItem[] = [];
  if (isRoleOverlap) {
    risks.push({
      severity: "high",
      title: "Functional Role Overlap",
      detail: `Both profiles lead with ${viewer.archetype}. Define clear CEO / build / distribution ownership before incorporating.`,
    });
  }
  if (cDiff >= 2) {
    risks.push({
      severity: "high",
      title: "Commitment & Runway Mismatch",
      detail: `${viewer.commitment} vs. ${candidate.commitment}. Set a dated transition trigger (e.g., first 5 paying pilots or pre-seed close).`,
    });
  } else if (cDiff === 1) {
    risks.push({
      severity: "medium",
      title: "Transition Timeline Gap",
      detail: `One founder is ${viewer.commitment} while the other is ${candidate.commitment}. Confirm weekly hour minimums during the first 60 days.`,
    });
  }
  if (bothEquity && !sameEquity) {
    risks.push({
      severity: "medium",
      title: "Equity Split Divergence",
      detail: `You expect ${viewer.equityRange} vs. their ${candidate.equityRange}. Align on a 4-year vesting schedule with a 1-year cliff upfront.`,
    });
  } else if (!bothEquity) {
    risks.push({
      severity: "low",
      title: "Equity Terms Not Disclosed",
      detail: "At least one dossier has not published equity expectations yet — clarify split logic before deep build commitment.",
    });
  }
  if (stageDiff >= 2) {
    risks.push({
      severity: "medium",
      title: "Venture Stage Velocity Gap",
      detail: `${viewer.stage} vs. ${candidate.stage} — align on whether you are joining an active build or co-originating from scratch.`,
    });
  }
  if (candidateProofCount === 0) {
    risks.push({
      severity: "low",
      title: "Limited Shipped Evidence",
      detail: "No traction blocks attached yet. Request a live walkthrough of prior shipped product, revenue, or code during intro call.",
    });
  }
  if (!sameCity && !bothRemoteOk) {
    risks.push({
      severity: "medium",
      title: "Location & In-Person Cadence",
      detail: `${viewer.city} vs. ${candidate.city} without mutual remote-first flag — confirm relocation or hybrid sprint cadence.`,
    });
  }

  // 9. Tailored Business Due-Diligence Prompts
  const diligencePrompts: string[] = [];
  if (isRoleOverlap) {
    diligencePrompts.push(
      `Who owns final commercial sign-off vs. product/architecture when both bring ${viewer.archetype} backgrounds?`
    );
  } else {
    diligencePrompts.push(
      `How do we split 90-day KPIs between ${viewer.archetype} deliverables and ${candidate.archetype} pipeline targets?`
    );
  }
  if (cDiff > 0 || !sameEquity) {
    diligencePrompts.push(
      `What milestone triggers full-time commitment and locks in our vesting / equity split (${viewer.equityRange || "TBD"} vs. ${candidate.equityRange || "TBD"})?`
    );
  } else {
    diligencePrompts.push(
      `What is each founder's personal financial runway (12–18 months) and capital contribution comfort before external fundraising?`
    );
  }
  diligencePrompts.push(
    `What single ${candidate.primaryVertical} customer proof point can we validate together in 7 days to test execution chemistry?`
  );

  // 10. Concrete 7-Day Trial Sprint Scope
  const suggestedSprint = isMutualComplementary
    ? `7-Day ${candidate.primaryVertical} Validation Sprint: You lead ${viewer.archetype} execution while they drive ${candidate.archetype} customer/pilot validation — review speed, candor, and output on Day 7 before locking equity.`
    : `7-Day ${candidate.primaryVertical} Discovery Sprint: Co-author a 1-page ICP & monetization memo, interview 5 target buyers, and ship one tangible demo artifact before formalizing co-founder terms.`;

  const verifiedBadges: string[] = [];
  if (candidate.verifiedSources?.sankalpVerified) verifiedBadges.push("S.A.N.K.A.L.P. Verified");
  if (candidate.verifiedSources?.github) verifiedBadges.push("GitHub");
  if (candidate.verifiedSources?.linkedin) verifiedBadges.push("LinkedIn");
  if (candidate.verifiedSources?.workEmail) verifiedBadges.push("Work Email");

  // Concise headline summary (preserved for cards & backward compatibility)
  const reasons: string[] = [];
  if (isMutualComplementary) {
    reasons.push(`Mutual ${viewer.archetype} ↔ ${candidate.archetype} match`);
  } else if (viewerWantsCandidate) {
    reasons.push(`Matches the ${candidate.archetype} role you are seeking`);
  }
  if (samePrimaryVertical) {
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
    coveragePct,
    comparedCount,
    totalComparable,
    confidenceLabel,
    excludedFields,
    synergies,
    risks,
    termComparisons,
    diligencePrompts,
    suggestedSprint,
    execution: {
      viewerRole: viewer.archetype,
      candidateRole: candidate.archetype,
      isMutualComplementary,
      isRoleOverlap,
      sharedSubDomains,
      candidateProofCount,
      candidateVerifiedProofCount,
      candidateExperienceCount: candidate.experience?.length ?? 0,
      verifiedBadges,
    },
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
