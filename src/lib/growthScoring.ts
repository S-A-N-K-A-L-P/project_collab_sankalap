/**
 * Pure Intelligent Lead Management & Explainable AI Scoring Engine.
 * Zero DB imports — exhaustively testable via `node --test`.
 *
 * Covers:
 * - Multi-source normalization & deduplication key generation
 * - Automatic company / seniority / vertical / tech-stack enrichment
 * - Deterministic 0–100 multi-factor Lead Scoring + Sales Handoff threshold
 * - SLA timer computation (Hot / Warm / Nurture tiers)
 * - Bulk CSV parsing with deduplication
 */

export const LEAD_SOURCES = [
  "web_form",
  "linkedin",
  "ads",
  "csv",
  "email",
  "referral",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_STAGES = [
  "new",
  "enriched",
  "qualified",
  "sales_handoff",
  "proposal",
  "won",
  "lost",
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export type LeadGrade = "hot" | "warm" | "nurture";

export interface LeadSignalInput {
  fullName: string;
  email: string;
  phone?: string;
  company?: string;
  roleTitle?: string;
  vertical?: string;
  techStack?: string[];
  source: LeadSource;
  tags?: string[];
  notes?: string;
  engagementCount?: number;
  consentStatus?: "granted" | "pending" | "revoked";
  doNotContact?: boolean;
  lastActivityAt?: Date | string | null;
  handoffThreshold?: number;
}

export interface EnrichedLeadMetadata {
  normalizedEmail: string;
  companyDomain: string;
  isCorporateEmail: boolean;
  inferredCompany: string;
  seniorityTier: "executive" | "director" | "manager" | "ic";
  inferredVertical: string;
  inferredTechStack: string[];
  autoTags: string[];
}

export interface LeadScoreResult {
  score: number;
  grade: LeadGrade;
  breakdown: {
    fit: number;          // 0–35
    intent: number;       // 0–35
    velocity: number;     // 0–15
    completeness: number; // 0–15
  };
  factors: string[];
  recommendedAction: string;
  shouldHandoffToSales: boolean;
}

export interface LeadSlaStatus {
  slaHours: number;
  slaDueAt: string;
  status: "met" | "on_track" | "at_risk" | "breached";
  remainingMinutes: number;
}

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "protonmail.com",
  "proton.me",
  "live.com",
  "rediffmail.com",
]);

const VERTICAL_PATTERNS: Array<{ name: string; re: RegExp }> = [
  {
    name: "FinTech",
    re: /(fintech|finscale|finserv|razorpay|cashfree|stripe|paycraft|payment|payments|credit|lending|bank|nbfc|ledger|finance|upi|wealth|insur)/i,
  },
  {
    name: "EdTech",
    re: /(edtech|edupulse|learnspark|education|learning|school|college|univ|course|campus|student|lms|academy)/i,
  },
  {
    name: "HealthTech",
    re: /(healthtech|medibridge|health|clinic|medical|hospital|pharma|biotech|care|doctor|wellness)/i,
  },
  {
    name: "Climate & EV",
    re: /(climate|solar|gridspark|\bev\b|electric|energy|green|carbon|battery|grid|sustain)/i,
  },
  {
    name: "Logistics",
    re: /(logistics|fleet|freight|supply|cargo|warehouse|delivery|mobility)/i,
  },
  {
    name: "Consumer & D2C",
    re: /(d2c|retail|commerce|shopify|nourishcraft|consumer|beauty|fashion)/i,
  },
  {
    name: "AgriTech",
    re: /(agritech|kisan|agri|farm|crop|mandi|soil|harvest)/i,
  },
  {
    name: "AI & SaaS",
    re: /(\bai\b|saas|cloud|software|analytics|crm|erp|labs)/i,
  },
];

const TECH_KEYWORDS: Array<{ label: string; re: RegExp }> = [
  { label: "Next.js", re: /\bnext\.?js\b/i },
  { label: "React", re: /\breact\b/i },
  { label: "Node.js", re: /\bnode\.?js\b/i },
  { label: "Python", re: /\bpython\b/i },
  { label: "AI/LLM", re: /\b(llm|gpt|llama|groq|rag|ai|ml)\b/i },
  { label: "HubSpot", re: /\bhubspot\b/i },
  { label: "Salesforce", re: /\bsalesforce\b/i },
  { label: "Stripe/Razorpay", re: /\b(stripe|razorpay|upi)\b/i },
  { label: "AWS/Cloud", re: /\b(aws|gcp|azure|cloud)\b/i },
  { label: "Shopify", re: /\bshopify\b/i },
];

export function normalizeLeadEmail(email: string): string {
  return String(email || "").trim().toLowerCase();
}

export function extractDomainFromEmail(email: string): string {
  const norm = normalizeLeadEmail(email);
  const at = norm.indexOf("@");
  return at > 0 ? norm.slice(at + 1) : "";
}

/**
 * Automatically enriches company name, corporate domain, role seniority,
 * vertical, tech stack signals, and tags from available lead context.
 */
export function enrichLeadSignals(input: LeadSignalInput): EnrichedLeadMetadata {
  const normalizedEmail = normalizeLeadEmail(input.email);
  const companyDomain = extractDomainFromEmail(normalizedEmail);
  const isCorporateEmail = Boolean(companyDomain && !FREE_EMAIL_DOMAINS.has(companyDomain));

  let inferredCompany = String(input.company || "").trim();
  if (!inferredCompany && isCorporateEmail) {
    const root = companyDomain.split(".")[0] || "";
    inferredCompany = root
      .split(/[-_]+/)
      .filter(Boolean)
      .map((p) => p[0].toUpperCase() + p.slice(1))
      .join(" ");
  }

  const role = String(input.roleTitle || "").toLowerCase();
  let seniorityTier: EnrichedLeadMetadata["seniorityTier"] = "ic";
  if (/\b(ceo|cto|cmo|cro|cfo|coo|founder|co-founder|cofounder|owner|partner|managing director|md)\b/i.test(role)) {
    seniorityTier = "executive";
  } else if (/\b(vp|vice president|head of|director|principal|avp|svp)\b/i.test(role)) {
    seniorityTier = "director";
  } else if (/\b(manager|lead|growth|marketing|sales|ops)\b/i.test(role)) {
    seniorityTier = "manager";
  }

  const corpus = [
    inferredCompany,
    companyDomain,
    input.roleTitle || "",
    input.vertical || "",
    input.notes || "",
    ...(input.tags || []),
    ...(input.techStack || []),
  ].join(" ");

  let inferredVertical = String(input.vertical || "").trim();
  if (!inferredVertical) {
    const matched = VERTICAL_PATTERNS.find((v) => v.re.test(corpus));
    inferredVertical = matched ? matched.name : "AI & SaaS";
  }

  const techSet = new Set<string>(
    (input.techStack || []).map((t) => t.trim()).filter(Boolean)
  );
  for (const tk of TECH_KEYWORDS) {
    if (tk.re.test(corpus)) techSet.add(tk.label);
  }
  const inferredTechStack = Array.from(techSet).slice(0, 6);

  const autoTags = new Set<string>(
    (input.tags || []).map((t) => t.trim()).filter(Boolean)
  );
  if (seniorityTier === "executive") autoTags.add("Decision Maker");
  if (isCorporateEmail) autoTags.add("Work Email");
  if (input.source === "web_form") autoTags.add("Inbound Demo");
  if (input.source === "referral") autoTags.add("Warm Referral");

  return {
    normalizedEmail,
    companyDomain,
    isCorporateEmail,
    inferredCompany: inferredCompany || "Independent",
    seniorityTier,
    inferredVertical,
    inferredTechStack,
    autoTags: Array.from(autoTags).slice(0, 8),
  };
}

/**
 * Deterministic explainable 0–100 lead scoring model.
 * Combines ICP fit, source/behavioral intent, recency velocity, and data completeness.
 */
export function scoreLeadDeterministic(
  input: LeadSignalInput,
  now = new Date()
): { enrichment: EnrichedLeadMetadata; scoring: LeadScoreResult } {
  const enrichment = enrichLeadSignals(input);
  const factors: string[] = [];

  // 1. ICP & Decision-Maker Fit (0–35)
  let fit = 8;
  if (enrichment.seniorityTier === "executive") {
    fit += 15;
    factors.push("Executive / Founder decision-maker role (+15)");
  } else if (enrichment.seniorityTier === "director") {
    fit += 11;
    factors.push("VP / Head-level budget influencer (+11)");
  } else if (enrichment.seniorityTier === "manager") {
    fit += 6;
    factors.push("Manager-level operational champion (+6)");
  }

  if (enrichment.isCorporateEmail) {
    fit += 8;
    factors.push(`Verified corporate domain (${enrichment.companyDomain}) (+8)`);
  }
  if (enrichment.inferredTechStack.length > 0) {
    fit += 4;
    factors.push(`Tech-stack match (${enrichment.inferredTechStack.slice(0, 2).join(", ")}) (+4)`);
  }
  fit = Math.min(35, fit);

  // 2. Source & Behavioral Intent (0–35)
  const sourceWeights: Record<LeadSource, number> = {
    referral: 22,
    web_form: 20,
    linkedin: 15,
    email: 14,
    ads: 12,
    csv: 8,
  };
  let intent = sourceWeights[input.source] ?? 10;
  if (input.source === "web_form" || input.source === "referral") {
    factors.push(`High-intent channel: ${input.source.replace("_", " ")} (+${intent})`);
  }

  const engagements = Math.max(0, Number(input.engagementCount ?? 0));
  const engagementBonus = Math.min(13, engagements * 4);
  intent += engagementBonus;
  if (engagementBonus > 0) {
    factors.push(`${engagements} tracked touchpoint(s) & content interactions (+${engagementBonus})`);
  }
  if (input.notes && /(demo|pricing|enterprise|quote|urgent|pilot|budget|buy)/i.test(input.notes)) {
    intent += 5;
    factors.push("Explicit buying / pilot intent keywords in notes (+5)");
  }
  intent = Math.min(35, intent);

  // 3. Recency / Velocity (0–15)
  let velocity = 12;
  if (input.lastActivityAt) {
    const ts = new Date(input.lastActivityAt).getTime();
    if (!Number.isNaN(ts)) {
      const hoursOld = Math.max(0, (now.getTime() - ts) / 3_600_000);
      if (hoursOld <= 24) velocity = 15;
      else if (hoursOld <= 72) velocity = 12;
      else if (hoursOld <= 168) velocity = 8;
      else velocity = 4;
    }
  }

  // 4. Data Completeness & Compliance Readiness (0–15)
  let completeness = 3;
  if (input.fullName?.trim()) completeness += 2;
  if (enrichment.inferredCompany && enrichment.inferredCompany !== "Independent") completeness += 3;
  if (input.roleTitle?.trim()) completeness += 2;
  if (input.phone?.trim()) completeness += 2;
  if (input.consentStatus !== "revoked" && !input.doNotContact) completeness += 3;
  completeness = Math.min(15, completeness);

  let total = fit + intent + velocity + completeness;
  if (input.doNotContact || input.consentStatus === "revoked") {
    total = Math.min(total, 15);
    factors.unshift("DPDP/GDPR opt-out or Do-Not-Contact active (capped)");
  }
  total = Math.max(0, Math.min(100, Math.round(total)));

  const grade: LeadGrade = total >= 75 ? "hot" : total >= 50 ? "warm" : "nurture";
  const threshold = input.handoffThreshold ?? 75;
  const shouldHandoffToSales =
    total >= threshold && !input.doNotContact && input.consentStatus !== "revoked";

  const recommendedAction =
    input.doNotContact || input.consentStatus === "revoked"
      ? "Suppress outreach — honor DPDP/GDPR opt-out."
      : shouldHandoffToSales
        ? "Auto-handoff to Sales Owner · send personalized executive demo follow-up within 2h SLA."
        : grade === "warm"
          ? "Enroll in 2-step consultative follow-up + share relevant vertical case study."
          : "Keep in AI Content Marketing nurture sequence until engagement rises.";

  return {
    enrichment,
    scoring: {
      score: total,
      grade,
      breakdown: { fit, intent, velocity, completeness },
      factors: factors.slice(0, 4),
      recommendedAction,
      shouldHandoffToSales,
    },
  };
}

/**
 * Evaluates SLA deadline & compliance state for a lead based on priority grade.
 * Hot: 2 hours · Warm: 24 hours · Nurture: 72 hours.
 */
export function evaluateLeadSla(params: {
  grade: LeadGrade;
  createdAt: Date | string;
  firstResponseAt?: Date | string | null;
  now?: Date;
}): LeadSlaStatus {
  const now = params.now ?? new Date();
  const slaHours = params.grade === "hot" ? 2 : params.grade === "warm" ? 24 : 72;
  const createdMs = new Date(params.createdAt).getTime() || now.getTime();
  const dueMs = createdMs + slaHours * 3_600_000;
  const slaDueAt = new Date(dueMs).toISOString();

  if (params.firstResponseAt) {
    const respMs = new Date(params.firstResponseAt).getTime();
    return {
      slaHours,
      slaDueAt,
      status: respMs <= dueMs ? "met" : "breached",
      remainingMinutes: 0,
    };
  }

  const remainingMs = dueMs - now.getTime();
  const remainingMinutes = Math.round(remainingMs / 60_000);
  if (remainingMs <= 0) {
    return { slaHours, slaDueAt, status: "breached", remainingMinutes };
  }
  if (remainingMs <= slaHours * 3_600_000 * 0.25) {
    return { slaHours, slaDueAt, status: "at_risk", remainingMinutes };
  }
  return { slaHours, slaDueAt, status: "on_track", remainingMinutes };
}

/**
 * Parses CSV text (`name,email,company,role,source,tags,notes`) and deduplicates by email.
 */
export function parseAndDedupeLeadsCsv(csvText: string): {
  leads: LeadSignalInput[];
  duplicateEmailsInCsv: number;
  skippedInvalid: number;
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { leads: [], duplicateEmailsInCsv: 0, skippedInvalid: 0 };
  }

  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const firstRow = splitRow(lines[0]).map((h) => h.toLowerCase());
  const hasHeader = firstRow.some((h) => h.includes("email") || h.includes("name"));
  const header = hasHeader
    ? firstRow
    : ["name", "email", "company", "role", "source", "tags", "notes"];
  const startIdx = hasHeader ? 1 : 0;

  const col = (keys: string[]) => header.findIndex((h) => keys.some((k) => h.includes(k)));
  const idxName = col(["name", "full"]);
  const idxEmail = col(["email", "mail"]);
  const idxCompany = col(["company", "org", "account"]);
  const idxRole = col(["role", "title", "position"]);
  const idxSource = col(["source", "channel"]);
  const idxTags = col(["tag"]);
  const idxNotes = col(["note", "message", "comment"]);

  const seen = new Set<string>();
  const leads: LeadSignalInput[] = [];
  let duplicateEmailsInCsv = 0;
  let skippedInvalid = 0;

  for (let i = startIdx; i < lines.length; i++) {
    const cells = splitRow(lines[i]);
    const email = normalizeLeadEmail(cells[idxEmail >= 0 ? idxEmail : 1] || "");
    if (!email || !email.includes("@")) {
      skippedInvalid += 1;
      continue;
    }
    if (seen.has(email)) {
      duplicateEmailsInCsv += 1;
      continue;
    }
    seen.add(email);

    const rawSource = (cells[idxSource] || "csv").toLowerCase().replace(/\s+/g, "_");
    const source: LeadSource = (LEAD_SOURCES as readonly string[]).includes(rawSource)
      ? (rawSource as LeadSource)
      : "csv";

    leads.push({
      fullName: (cells[idxName >= 0 ? idxName : 0] || email.split("@")[0]).trim(),
      email,
      company: idxCompany >= 0 ? cells[idxCompany] || "" : "",
      roleTitle: idxRole >= 0 ? cells[idxRole] || "" : "",
      source,
      tags:
        idxTags >= 0 && cells[idxTags]
          ? cells[idxTags]
              .split(/[;|]+/)
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
      notes: idxNotes >= 0 ? cells[idxNotes] || "" : "",
      consentStatus: "granted",
    });
  }

  return { leads, duplicateEmailsInCsv, skippedInvalid };
}
