export const VALID_VERTICALS = [
  "FinTech",
  "EdTech",
  "AI & SaaS",
  "HealthTech",
  "AgriTech",
  "Logistics",
  "Climate & EV",
  "Consumer & D2C",
] as const;

export type ValidVertical = (typeof VALID_VERTICALS)[number];

export const VALID_ARCHETYPES = [
  "Technical / CTO",
  "Product & Design",
  "GTM / Sales / Growth",
  "Domain / Ops / Finance",
  "Solo Founder",
] as const;

export type ValidArchetype = (typeof VALID_ARCHETYPES)[number];

export const VALID_STAGES = [
  "Exploring Ideas",
  "Validating Problem",
  "MVP Built",
  "Early Revenue",
  "Seed Backed",
] as const;

export type ValidStage = (typeof VALID_STAGES)[number];

export const VALID_COMMITMENTS = [
  "Full-time Now",
  "Transitioning (30–90d)",
  "Nights & Weekends",
] as const;

export type ValidCommitment = (typeof VALID_COMMITMENTS)[number];

export interface RawUserRecord {
  _id: string;
  name?: string;
  email?: string;
  handle?: string;
  avatar?: string;
  location?: string;
  bio?: string;
  skills?: string[];
  github?: string;
  universityName?: string;
  techStackPreference?: string;
  role?: string;
  reputation?: number;
}

export interface RawPortfolioRecord {
  userId: string;
  headline?: string;
  tagline?: string;
  aboutLong?: string;
  experience?: Array<{
    role?: string;
    org?: string;
    start?: string;
    end?: string;
    summary?: string;
  }>;
  links?: Array<{
    label?: string;
    url?: string;
    icon?: string;
  }>;
}

export interface RawProjectRecord {
  _id: string;
  title?: string;
  description?: string;
  status?: string;
  progress?: number;
  version?: string;
  coverImage?: string;
  liveUrl?: string;
  githubRepo?: string;
  techStack?: string[];
  tags?: string[];
  lead?: string;
  members?: string[];
}

export interface RawProposalRecord {
  _id: string;
  title?: string;
  description?: string;
  problemStatement?: string;
  status?: string;
  stage?: string;
  upvotes?: number;
  techStack?: string[];
  requiredSkills?: string[];
  createdBy?: string;
  projectLead?: string;
  contributors?: string[];
}

export interface HydratedTractionCard {
  id: string;
  title: string;
  metric: string;
  description: string;
  url: string;
  verified: boolean;
  source: "manual" | "github" | "sankalp";
}

export interface HydratedFounderDraft {
  userId: string;
  handle: string;
  fullName: string;
  headline: string;
  avatarUrl: string;
  coverPhotoUrl: string;
  city: string;
  remoteOk: boolean;
  archetype: ValidArchetype;
  yearsExperience: number;
  primaryVertical: ValidVertical;
  secondaryVerticals: string[];
  subDomainTags: string[];
  startupName: string;
  thesis: string;
  stage: ValidStage;
  commitment: ValidCommitment;
  lookingForRoles: string[];
  lookingForNote: string;
  equityRange: string;
  tractionCards: HydratedTractionCard[];
  experience: Array<{ role: string; company: string; period: string; highlight: string }>;
  education: Array<{ institution: string; degree: string; year: string }>;
  skills: string[];
  linkedinUrl: string;
  githubUrl: string;
  websiteUrl: string;
  verifiedSources: {
    github: boolean;
    linkedin: boolean;
    workEmail: boolean;
    sankalpVerified: boolean;
  };
  themeId: "alabaster";
  isListed: boolean;
}

export interface ExistingProfileSnapshot {
  handle?: string;
  fullName?: string;
  headline?: string;
  avatarUrl?: string;
  coverPhotoUrl?: string;
  city?: string;
  archetype?: string;
  primaryVertical?: string;
  secondaryVerticals?: string[];
  thesis?: string;
  stage?: string;
  commitment?: string;
  lookingForRoles?: string[];
  lookingForNote?: string;
  tractionCards?: HydratedTractionCard[];
  experience?: Array<{ role: string; company: string; period?: string; highlight?: string }>;
  education?: Array<{ institution: string; degree?: string; year?: string }>;
  skills?: string[];
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
  verifiedSources?: {
    github?: boolean;
    linkedin?: boolean;
    workEmail?: boolean;
    sankalpVerified?: boolean;
  };
}

const LOW_SIGNAL_EXACT = new Set([
  "test",
  "testing",
  "test1",
  "test2",
  "test123",
  "demo",
  "sample",
  "asdf",
  "asdfg",
  "qwerty",
  "abc",
  "xyz",
  "none",
  "na",
  "n/a",
  "nil",
  "null",
  "undefined",
  "hi",
  "hello",
  "hii",
  "hiii",
  "ok",
  "okay",
  "vdhsh",
  "asdfgh",
  "temp",
  "placeholder",
  "something",
  "nothing",
]);

const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "auth",
  "discover",
  "founder",
  "founders",
  "founder-network",
  "login",
  "logout",
  "moderation",
  "new",
  "profile",
  "register",
  "settings",
  "support",
]);

const VERTICAL_KEYWORDS: Array<{ vertical: ValidVertical; pattern: RegExp }> = [
  {
    vertical: "FinTech",
    pattern:
      /\b(fintech|upi|payment|payments|credit|lending|bank|banking|ledger|finance|financial|wallet|nbfc|gst|invoice|trading|quant|crypto|blockchain|defi|web3|insurtech|stock)\b/i,
  },
  {
    vertical: "EdTech",
    pattern:
      /\b(edtech|education|learning|student|students|course|courses|tutor|tutoring|school|college|campus|university|exam|ncert|lms|quiz|mentor|mentorship|study|classroom)\b/i,
  },
  {
    vertical: "HealthTech",
    pattern:
      /\b(healthtech|health|healthcare|clinic|medical|medicine|doctor|patient|hospital|bio|biotech|wellness|fitness|diagnostic|pharma|abdm|mental health|telemedicine)\b/i,
  },
  {
    vertical: "AgriTech",
    pattern:
      /\b(agritech|agri|agriculture|farm|farmer|farming|crop|soil|mandi|harvest|irrigation|horticulture|livestock)\b/i,
  },
  {
    vertical: "Climate & EV",
    pattern:
      /\b(climate|solar|ev|electric vehicle|energy|carbon|green|sustainability|renewable|battery|grid|cleantech|recycle|waste|water)\b/i,
  },
  {
    vertical: "Logistics",
    pattern:
      /\b(logistics|fleet|supply chain|delivery|freight|warehouse|shipping|tracking|routing|mobility|transport|cargo|last mile)\b/i,
  },
  {
    vertical: "Consumer & D2C",
    pattern:
      /\b(d2c|commerce|ecommerce|e-commerce|retail|consumer|shopping|shop|marketplace|brand|fashion|food|travel|social|creator|community|media|gaming|entertainment)\b/i,
  },
  {
    vertical: "AI & SaaS",
    pattern:
      /\b(ai|ml|llm|gpt|agent|agents|saas|cloud|devops|automation|developer|devtools|workflow|analytics|data|software|api|next\.js|react|typescript|python|node|full[- ]?stack|backend|frontend|mobile|flutter|android|ios|cybersecurity|security|erp|crm|git)\b/i,
  },
];

const PRIVILEGED_ROLES = new Set([
  "sankalp_member",
  "sankalp_associate",
  "platform_moderator",
  "master_admin",
  "admin",
  "superadmin",
  "moderator",
  "associate",
]);

/**
 * Returns true if a piece of text looks like test gibberish or an empty placeholder
 * (e.g. "test", "vdhsh", "asdf", "n/a") so we don't surface noisy text on luxury cards.
 */
export function isLowSignalText(raw?: string | null): boolean {
  const cleaned = String(raw ?? "").trim();
  if (cleaned.length < 3) return true;
  const lower = cleaned.toLowerCase();
  if (LOW_SIGNAL_EXACT.has(lower)) return true;
  if (/^(test|demo|sample|asdf|qwer|temp)[\s_-]*\d*$/i.test(lower)) return true;
  if (/^(.)\1{2,}$/.test(lower)) return true;
  // Detect keyboard-row mashing of any length (e.g. "asdfgfdsasdf", "qwertyyu", "zxcvbnm")
  if (!cleaned.includes(" ") && /(asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|zxcv|xcvb|cvbn|fdsa|gfds|hgfd)/i.test(lower)) {
    return true;
  }
  // Single word with 5+ consecutive consonants and no vowels (e.g. "vdhsh", "xzqwr")
  if (!cleaned.includes(" ") && cleaned.length <= 16 && /^[bcdfghjklmnpqrstvwxyz]+$/i.test(cleaned)) {
    const knownAcronyms = new Set(["ml", "ai", "sre", "llm", "nlp", "cv", "dbms", "html", "css", "sql", "php", "cpp", "jsx", "tsx", "aws", "gcp", "jwt", "mvc", "rest", "grpc", "npm", "git"]);
    if (!knownAcronyms.has(lower)) return true;
  }
  return false;
}

export function cleanDisplayTitle(raw?: string | null): string {
  const trimmed = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (trimmed && trimmed === trimmed.toLowerCase() && /[a-z]/.test(trimmed)) {
    return trimmed
      .split(" ")
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
      .join(" ");
  }
  return trimmed;
}

export function cleanPersonName(raw?: string | null, email?: string): string {
  let name = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!name || isLowSignalText(name)) {
    const local = String(email ?? "founder").split("@")[0].replace(/[._-]+/g, " ").trim();
    name = local || "SANKALP Builder";
  }
  // Normalize all-lowercase words (e.g. "tushar" or "Arnav sood" -> "Arnav Sood")
  // while preserving mixed-case words like "McKinsey" or "DeHaat".
  name = name
    .split(" ")
    .map((part) => {
      if (!part) return "";
      if (part === part.toLowerCase() && /^[a-z]/.test(part)) {
        return part[0].toUpperCase() + part.slice(1);
      }
      return part;
    })
    .join(" ");
  return name.slice(0, 80);
}

export function deriveGithubAvatarUrl(githubUrl?: string): string {
  if (!githubUrl) return "";
  const match = githubUrl.match(/^https?:\/\/(?:www\.)?github\.com\/([a-zA-Z0-9-]{1,39})(?:\/|$)/i);
  if (!match) return "";
  const handle = match[1];
  if (["orgs", "topics", "features", "explore", "settings"].includes(handle.toLowerCase())) {
    return "";
  }
  return `https://github.com/${handle}.png?size=400`;
}

export function normalizeHandle(raw?: string | null, fallbackName?: string, userId?: string): string {
  const baseSource =
    (raw && raw.trim()) ||
    (fallbackName && fallbackName.trim()) ||
    "founder";
  let slug = baseSource
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 26);

  if (slug.length < 3 || RESERVED_HANDLES.has(slug)) {
    const tail = (userId || "sankalp").slice(-4).toLowerCase().replace(/[^a-z0-9]/g, "0");
    slug = `${slug || "builder"}-${tail}`.slice(0, 30);
  }
  return slug;
}

export function allocateUniqueHandle(
  preferred: string,
  takenHandles: Set<string>,
  userId: string
): string {
  const base = normalizeHandle(preferred, undefined, userId);
  if (!takenHandles.has(base)) {
    takenHandles.add(base);
    return base;
  }
  const suffix4 = userId.slice(-4).toLowerCase().replace(/[^a-z0-9]/g, "") || "01";
  const withHash = `${base.slice(0, 24)}-${suffix4}`;
  if (!takenHandles.has(withHash)) {
    takenHandles.add(withHash);
    return withHash;
  }
  let counter = 2;
  while (takenHandles.has(`${base.slice(0, 24)}-${counter}`)) {
    counter += 1;
  }
  const unique = `${base.slice(0, 24)}-${counter}`;
  takenHandles.add(unique);
  return unique;
}

export function inferVerticalsFromSignals(text: string): {
  primary: ValidVertical;
  secondary: ValidVertical[];
} {
  const matches: ValidVertical[] = [];
  for (const entry of VERTICAL_KEYWORDS) {
    if (entry.pattern.test(text)) {
      matches.push(entry.vertical);
    }
  }
  if (matches.length === 0) {
    return { primary: "AI & SaaS", secondary: [] };
  }
  return {
    primary: matches[0],
    secondary: matches.slice(1, 3),
  };
}

export function inferArchetypeFromSignals(text: string): ValidArchetype {
  if (/\b(figma|ui\/ux|ux design|ui design|product design|product manager|product lead|framer|wireframe)\b/i.test(text)) {
    return "Product & Design";
  }
  if (/\b(growth|marketing|gtm|go-to-market|sales|bd|business development|seo|content strategy|brand|outreach)\b/i.test(text)) {
    return "GTM / Sales / Growth";
  }
  if (/\b(operations|supply chain|finance|chartered|clinical|legal|compliance|policy|procurement)\b/i.test(text)) {
    return "Domain / Ops / Finance";
  }
  return "Technical / CTO";
}

export function inferLookingForRoles(archetype: ValidArchetype): string[] {
  switch (archetype) {
    case "Product & Design":
      return ["Technical / CTO", "GTM / Sales / Growth"];
    case "GTM / Sales / Growth":
      return ["Technical / CTO", "Product & Design"];
    case "Domain / Ops / Finance":
      return ["Technical / CTO", "GTM / Sales / Growth"];
    default:
      return ["GTM / Sales / Growth", "Product & Design"];
  }
}

export function extractCleanSkills(
  userSkills: string[] = [],
  techStackPref = "",
  extraStacks: string[] = []
): string[] {
  const splitTokens = (val: string) =>
    val
      .split(/[,/|·•]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 32 && !isLowSignalText(s));

  const seen = new Map<string, string>();
  const push = (item: string) => {
    const key = item.toLowerCase();
    if (!seen.has(key)) seen.set(key, item);
  };

  for (const s of userSkills) {
    for (const token of splitTokens(s)) push(token);
  }
  for (const token of splitTokens(techStackPref)) push(token);
  for (const s of extraStacks) {
    for (const token of splitTokens(s)) push(token);
  }

  const list = Array.from(seen.values()).slice(0, 8);
  return list.length > 0 ? list : ["Full-Stack Engineering"];
}

export function normalizeUrl(raw?: string | null, prefix?: string): string {
  const val = String(raw ?? "").trim();
  if (!val || isLowSignalText(val)) return "";
  if (/^https?:\/\//i.test(val)) return val.slice(0, 260);
  if (prefix && !val.includes(" ") && !val.includes("/")) {
    return `${prefix}${val}`.slice(0, 260);
  }
  if (val.includes(".") && !val.includes(" ")) {
    return `https://${val}`.slice(0, 260);
  }
  return "";
}

export function isPrivilegedMemberRole(role?: string): boolean {
  return PRIVILEGED_ROLES.has(String(role ?? "user").trim().toLowerCase());
}

/**
 * Deterministically builds a clean, rich FounderProfile draft from an existing
 * S.A.N.K.A.L.P. User plus their Portfolio, Projects, and Proposals.
 */
export function buildHydratedFounderDraft(input: {
  user: RawUserRecord;
  portfolio?: RawPortfolioRecord | null;
  projects: RawProjectRecord[];
  proposals: RawProposalRecord[];
  uniqueHandle: string;
}): HydratedFounderDraft {
  const { user, portfolio, projects, proposals, uniqueHandle } = input;
  const fullName = cleanPersonName(user.name, user.email);

  const validProjects = projects.filter((p) => !isLowSignalText(p.title));
  const validProposals = proposals.filter((p) => !isLowSignalText(p.title));

  const extraStacks = [
    ...validProjects.flatMap((p) => [...(p.techStack || []), ...(p.tags || [])]),
    ...validProposals.flatMap((p) => [...(p.techStack || []), ...(p.requiredSkills || [])]),
  ];
  const skills = extractCleanSkills(user.skills || [], user.techStackPreference || "", extraStacks);

  const signalCorpus = [
    user.techStackPreference || "",
    user.bio || "",
    skills.join(" "),
    portfolio?.headline || "",
    portfolio?.tagline || "",
    portfolio?.aboutLong || "",
    ...validProjects.map((p) => `${p.title || ""} ${p.description || ""}`),
    ...validProposals.map((p) => `${p.title || ""} ${p.description || ""} ${p.problemStatement || ""}`),
  ].join(" ");

  const { primary: primaryVertical, secondary: secondaryVerticals } =
    inferVerticalsFromSignals(signalCorpus);
  const archetype = inferArchetypeFromSignals(
    `${user.techStackPreference || ""} ${user.bio || ""} ${portfolio?.headline || ""} ${skills.join(" ")}`
  );
  const lookingForRoles = inferLookingForRoles(archetype);

  const githubUrl = normalizeUrl(
    user.github || portfolio?.links?.find((l) => l.icon === "github" || /github\.com/i.test(l.url || ""))?.url,
    "https://github.com/"
  );
  const linkedinUrl = normalizeUrl(
    portfolio?.links?.find((l) => l.icon === "linkedin" || /linkedin\.com/i.test(l.url || ""))?.url
  );
  const websiteUrl = normalizeUrl(
    portfolio?.links?.find((l) => l.icon === "globe" || (l.url && !/github|linkedin/i.test(l.url)))?.url
  );

  const cleanBio = !isLowSignalText(user.bio) ? String(user.bio).trim() : "";
  const cleanPortfolioHeadline = !isLowSignalText(portfolio?.headline)
    ? String(portfolio?.headline).trim()
    : "";
  const cleanPortfolioAbout = !isLowSignalText(portfolio?.aboutLong || portfolio?.tagline)
    ? String(portfolio?.aboutLong || portfolio?.tagline).trim()
    : "";
  const cleanUniversity = !isLowSignalText(user.universityName)
    ? String(user.universityName).trim()
    : "";

  const headline = (
    cleanPortfolioHeadline ||
    (validProjects[0]?.title
      ? `Building ${validProjects[0].title} · ${skills.slice(0, 2).join(" & ")}`
      : cleanUniversity
        ? `${archetype} · ${skills.slice(0, 2).join(" & ")} · ${cleanUniversity}`
        : `${archetype} · ${skills.slice(0, 2).join(" & ")}`)
  ).slice(0, 140);

  const thesis = (
    cleanBio ||
    cleanPortfolioAbout ||
    (validProjects[0]?.description && !isLowSignalText(validProjects[0].description)
      ? validProjects[0].description.trim()
      : validProposals[0]?.problemStatement && !isLowSignalText(validProposals[0].problemStatement)
        ? validProposals[0].problemStatement.trim()
        : `Building applied ${primaryVertical} products with ${skills.slice(0, 3).join(", ")} inside the S.A.N.K.A.L.P. engineering network.`)
  ).slice(0, 360);

  const hasShippedProject = validProjects.some(
    (p) => p.status === "completed" || Boolean(p.liveUrl) || (p.progress ?? 0) >= 75
  );
  const stage: ValidStage = hasShippedProject
    ? "MVP Built"
    : validProjects.length > 0 || validProposals.length > 0
      ? "Validating Problem"
      : "Exploring Ideas";

  const tractionCards: HydratedTractionCard[] = [];

  for (const proj of validProjects.slice(0, 3)) {
    const metric = proj.version
      ? `Shipped · ${proj.version}`
      : proj.status === "completed"
        ? "Shipped on SANKALP"
        : (proj.progress ?? 0) > 0
          ? `${proj.progress}% Complete`
          : (proj.techStack || []).slice(0, 2).join(" · ") || "Active Build";
    tractionCards.push({
      id: `sankalp-proj-${proj._id}`,
      title: cleanDisplayTitle(proj.title).slice(0, 90),
      metric: metric.slice(0, 48),
      description: (!isLowSignalText(proj.description) ? String(proj.description).trim() : "").slice(
        0,
        260
      ),
      url: normalizeUrl(proj.liveUrl || proj.githubRepo),
      verified: true,
      source: "sankalp",
    });
  }

  for (const prop of validProposals.slice(0, Math.max(0, 3 - tractionCards.length))) {
    const upvotes = prop.upvotes ?? 0;
    const metric =
      upvotes > 0
        ? `${upvotes} Upvotes · ${prop.stage || "Proposal"}`
        : (prop.techStack || []).slice(0, 2).join(" · ") || "SANKALP Proposal";
    tractionCards.push({
      id: `sankalp-prop-${prop._id}`,
      title: cleanDisplayTitle(prop.title).slice(0, 90),
      metric: metric.slice(0, 48),
      description: (
        !isLowSignalText(prop.problemStatement || prop.description)
          ? String(prop.problemStatement || prop.description).trim()
          : ""
      ).slice(0, 260),
      url: "",
      verified: prop.status === "approved" || prop.status === "active",
      source: "sankalp",
    });
  }

  if (githubUrl && tractionCards.length < 2) {
    const ghHandle = githubUrl.replace(/^https?:\/\/github\.com\//i, "").replace(/\/.*$/, "");
    tractionCards.push({
      id: `sankalp-gh-${user._id}`,
      title: ghHandle ? `Verified GitHub Builder (@${ghHandle})` : "Verified GitHub Builder",
      metric: skills.slice(0, 2).join(" · ").slice(0, 48),
      description: `Open-source & Syncro engineering footprint connected via S.A.N.K.A.L.P.`,
      url: githubUrl,
      verified: true,
      source: "github",
    });
  }

  if (tractionCards.length === 0) {
    const rep = user.reputation ?? 0;
    tractionCards.push({
      id: `sankalp-member-${user._id}`,
      title: cleanUniversity
        ? `S.A.N.K.A.L.P. Builder · ${cleanUniversity}`.slice(0, 90)
        : `S.A.N.K.A.L.P. ${primaryVertical} Builder`,
      metric: (rep > 0 ? `${rep} Rep · ${skills[0]}` : skills.slice(0, 2).join(" · ")).slice(0, 48),
      description: `Active member focusing on ${skills.slice(0, 3).join(", ")}.`,
      url: "",
      verified: isPrivilegedMemberRole(user.role),
      source: "sankalp",
    });
  }

  const experience = (portfolio?.experience || [])
    .filter((e) => !isLowSignalText(e.role) && !isLowSignalText(e.org))
    .slice(0, 4)
    .map((e) => ({
      role: String(e.role).trim().slice(0, 80),
      company: String(e.org).trim().slice(0, 80),
      period: [e.start, e.end].filter(Boolean).join(" – ").slice(0, 40),
      highlight: String(e.summary || "").trim().slice(0, 240),
    }));

  const education = cleanUniversity
    ? [{ institution: cleanUniversity.slice(0, 100), degree: "S.A.N.K.A.L.P. Engineering Cohort", year: "" }]
    : [];

  const city =
    !isLowSignalText(user.location) ? String(user.location).trim().slice(0, 60) : "India";

  const avatarUrl = normalizeUrl(user.avatar) || deriveGithubAvatarUrl(githubUrl);
  const coverPhotoUrl =
    validProjects.map((p) => normalizeUrl(p.coverImage)).find(Boolean) || "";

  return {
    userId: user._id,
    handle: uniqueHandle,
    fullName,
    headline,
    avatarUrl,
    coverPhotoUrl,
    city,
    remoteOk: true,
    archetype,
    yearsExperience: hasShippedProject ? 2 : 1,
    primaryVertical,
    secondaryVerticals,
    subDomainTags: skills.slice(0, 4),
    startupName: validProjects[0]?.title ? String(validProjects[0].title).trim().slice(0, 80) : "",
    thesis,
    stage,
    commitment: isPrivilegedMemberRole(user.role) ? "Full-time Now" : "Transitioning (30–90d)",
    lookingForRoles,
    lookingForNote: `Open to complementary ${lookingForRoles[0]} co-founders & 7-day S.A.N.K.A.L.P. build sprints.`,
    equityRange: "Equal 50/50",
    tractionCards,
    experience,
    education,
    skills,
    linkedinUrl,
    githubUrl,
    websiteUrl,
    verifiedSources: {
      github: Boolean(githubUrl),
      linkedin: Boolean(linkedinUrl),
      workEmail: false,
      sankalpVerified: isPrivilegedMemberRole(user.role) || hasShippedProject,
    },
    themeId: "alabaster",
    isListed: true,
  };
}

/**
 * Computes a non-destructive repair patch for an existing FounderProfile.
 * Preserves user-authored fields while fixing missing/corrupted metadata,
 * stripping noisy auto-imported test cards, and attaching verified S.A.N.K.A.L.P. proof.
 */
export function computeProfileRepairPatch(
  existing: ExistingProfileSnapshot,
  draft: HydratedFounderDraft
): { patch: Record<string, unknown>; addedProofCount: number; repairedHandle: boolean } {
  const patch: Record<string, unknown> = {};
  let addedProofCount = 0;
  let repairedHandle = false;

  if (!existing.handle || existing.handle.trim().length < 3) {
    patch.handle = draft.handle;
    repairedHandle = true;
  }

  if (
    !existing.fullName ||
    isLowSignalText(existing.fullName) ||
    existing.fullName !== cleanPersonName(existing.fullName)
  ) {
    patch.fullName = draft.fullName;
  }

  const headlineIsDefault =
    !existing.headline ||
    existing.headline.trim() === "Building on S.A.N.K.A.L.P." ||
    isLowSignalText(existing.headline);
  if (headlineIsDefault && draft.headline) {
    patch.headline = draft.headline;
  }

  if (!existing.thesis || isLowSignalText(existing.thesis)) {
    patch.thesis = draft.thesis;
  }

  if (!existing.city || isLowSignalText(existing.city)) {
    patch.city = draft.city;
  }

  if (!existing.avatarUrl && draft.avatarUrl) {
    patch.avatarUrl = draft.avatarUrl;
  }
  if (!existing.coverPhotoUrl && draft.coverPhotoUrl) {
    patch.coverPhotoUrl = draft.coverPhotoUrl;
  }

  if (!existing.githubUrl && draft.githubUrl) {
    patch.githubUrl = draft.githubUrl;
  }
  if (!existing.linkedinUrl && draft.linkedinUrl) {
    patch.linkedinUrl = draft.linkedinUrl;
  }
  if (!existing.websiteUrl && draft.websiteUrl) {
    patch.websiteUrl = draft.websiteUrl;
  }

  if (
    !existing.primaryVertical ||
    !VALID_VERTICALS.includes(existing.primaryVertical as ValidVertical)
  ) {
    patch.primaryVertical = draft.primaryVertical;
  }

  if (
    !existing.archetype ||
    !VALID_ARCHETYPES.includes(existing.archetype as ValidArchetype)
  ) {
    patch.archetype = draft.archetype;
  }

  if (!existing.stage || !VALID_STAGES.includes(existing.stage as ValidStage)) {
    patch.stage = draft.stage;
  }

  if (
    !existing.commitment ||
    !VALID_COMMITMENTS.includes(existing.commitment as ValidCommitment)
  ) {
    patch.commitment = draft.commitment;
  }

  if (!existing.lookingForRoles || existing.lookingForRoles.length === 0) {
    patch.lookingForRoles = draft.lookingForRoles;
  }

  const currentSkills = Array.isArray(existing.skills) ? existing.skills : [];
  const sanitizedSkills = currentSkills.filter((s) => !isLowSignalText(s));
  if (sanitizedSkills.length === 0) {
    patch.skills = draft.skills;
  } else if (sanitizedSkills.length !== currentSkills.length) {
    patch.skills = sanitizedSkills;
  }

  if ((!existing.education || existing.education.length === 0) && draft.education.length > 0) {
    patch.education = draft.education;
  }

  if ((!existing.experience || existing.experience.length === 0) && draft.experience.length > 0) {
    patch.experience = draft.experience;
  }

  // Clean out low-signal auto-imported proof cards and attach missing verified S.A.N.K.A.L.P. cards
  const currentCards = Array.isArray(existing.tractionCards) ? existing.tractionCards : [];
  const cleanedCurrent = currentCards
    .filter((c) => c.source === "manual" || !isLowSignalText(c.title))
    .map((c) =>
      c.source === "manual" ? c : { ...c, title: cleanDisplayTitle(c.title).slice(0, 90) }
    );
  const titleChanged = cleanedCurrent.some((c, i) => currentCards[i] && c.title !== currentCards[i].title);
  const existingKeys = new Set(
    cleanedCurrent.map((c) => `${c.id}|${c.title.toLowerCase()}`)
  );
  const existingIds = new Set(cleanedCurrent.map((c) => c.id));
  const existingTitles = new Set(cleanedCurrent.map((c) => c.title.toLowerCase()));

  const additions: HydratedTractionCard[] = [];
  for (const card of draft.tractionCards) {
    // Only attach fallback member card if the user has zero cards
    if (card.id.startsWith("sankalp-member-") && cleanedCurrent.length + additions.length > 0) {
      continue;
    }
    const key = `${card.id}|${card.title.toLowerCase()}`;
    if (
      !existingKeys.has(key) &&
      !existingIds.has(card.id) &&
      !existingTitles.has(card.title.toLowerCase())
    ) {
      additions.push(card);
    }
  }

  if (cleanedCurrent.length !== currentCards.length || titleChanged || additions.length > 0) {
    patch.tractionCards = [...cleanedCurrent, ...additions].slice(0, 8);
    addedProofCount = additions.length;
  }

  const nextVerified = {
    github: Boolean(existing.verifiedSources?.github) || draft.verifiedSources.github,
    linkedin: Boolean(existing.verifiedSources?.linkedin) || draft.verifiedSources.linkedin,
    workEmail: Boolean(existing.verifiedSources?.workEmail),
    sankalpVerified:
      Boolean(existing.verifiedSources?.sankalpVerified) || draft.verifiedSources.sankalpVerified,
  };
  if (
    nextVerified.github !== Boolean(existing.verifiedSources?.github) ||
    nextVerified.linkedin !== Boolean(existing.verifiedSources?.linkedin) ||
    nextVerified.sankalpVerified !== Boolean(existing.verifiedSources?.sankalpVerified)
  ) {
    patch.verifiedSources = nextVerified;
  }

  return { patch, addedProofCount, repairedHandle };
}
