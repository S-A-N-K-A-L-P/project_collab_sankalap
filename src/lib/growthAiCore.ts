/**
 * Shared Open-Source AI Core — powered by Groq Llama 3.3 70B (`llama-3.3-70b-versatile`)
 * via OpenAI-compatible HTTP API, with an automatic deterministic fallback whenever
 * `GROQ_API_KEY` is not yet configured so live demos never break.
 */

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

export type AiProviderKind = "groq-llama-3.3-70b" | "open-heuristic-fallback";

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 10);
}

export function getAiEngineMeta() {
  return {
    configured: isGroqConfigured(),
    provider: (isGroqConfigured() ? "groq-llama-3.3-70b" : "open-heuristic-fallback") as AiProviderKind,
    model: isGroqConfigured() ? DEFAULT_MODEL : "deterministic-growth-v1",
  };
}

async function callGroqJson<T>(systemPrompt: string, userPrompt: string): Promise<T | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14_000);
    const res = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        temperature: 0.35,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (!raw || typeof raw !== "string") return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function aiExplainLeadScore(input: {
  fullName: string;
  company: string;
  roleTitle: string;
  vertical: string;
  source: string;
  score: number;
  grade: string;
  factors: string[];
  notes?: string;
}): Promise<{
  aiRationale: string;
  recommendedAction: string;
  provider: AiProviderKind;
}> {
  const groq = await callGroqJson<{ aiRationale?: string; recommendedAction?: string }>(
    "You are a B2B Revenue Operations AI analyst. Return valid JSON with keys `aiRationale` (2 concise sentences explaining buying intent and ICP fit) and `recommendedAction` (1 concrete next step for sales/marketing).",
    JSON.stringify(input)
  );

  if (groq?.aiRationale && groq?.recommendedAction) {
    return {
      aiRationale: String(groq.aiRationale).slice(0, 420),
      recommendedAction: String(groq.recommendedAction).slice(0, 240),
      provider: "groq-llama-3.3-70b",
    };
  }

  return {
    aiRationale: `${input.fullName} (${input.roleTitle || "Stakeholder"} at ${input.company}) scored ${input.score}/100 (${input.grade.toUpperCase()}) in ${input.vertical}. Key signals: ${input.factors.slice(0, 2).join("; ") || "baseline inbound inquiry"}.`,
    recommendedAction:
      input.score >= 75
        ? `Route ${input.fullName} to Sales immediately and send an executive 15-minute discovery note referencing ${input.vertical} ROI.`
        : `Schedule a personalized value-first follow-up with a ${input.vertical} customer benchmark before asking for a call.`,
    provider: "open-heuristic-fallback",
  };
}

export async function aiGenerateFollowUpDraft(input: {
  leadName: string;
  company: string;
  roleTitle: string;
  vertical: string;
  score: number;
  channel: "email" | "linkedin" | "whatsapp";
  tone: string;
  objective: string;
  notes?: string;
}): Promise<{
  subject: string;
  body: string;
  provider: AiProviderKind;
}> {
  const groq = await callGroqJson<{ subject?: string; body?: string }>(
    "You are an expert B2B sales & growth copywriter. Write concise, authentic, non-spammy human-in-the-loop follow-up drafts. Return strict JSON with keys `subject` (empty string if whatsapp) and `body` (under 130 words, clear low-friction CTA).",
    JSON.stringify(input)
  );

  if (groq?.body) {
    return {
      subject: String(groq.subject ?? "").slice(0, 140),
      body: String(groq.body).slice(0, 1500),
      provider: "groq-llama-3.3-70b",
    };
  }

  const firstName = input.leadName.split(/\s+/)[0] || "there";
  const subject =
    input.channel === "whatsapp"
      ? ""
      : `${input.company} × ${input.vertical} growth workflow (${input.objective})`;

  const body =
    input.channel === "whatsapp"
      ? `Hi ${firstName}, noticed your team at ${input.company} is scaling in ${input.vertical}. We built an AI lead-to-revenue playbook that cuts manual follow-up time by 60% while keeping brand approvals human-in-the-loop. Open to a quick 10-min walkthrough this week?`
      : `Hi ${firstName},\n\nThanks for connecting from ${input.company}. Given your focus as ${input.roleTitle || "a growth leader"} in ${input.vertical}, I put together a short breakdown tailored to ${input.objective.toLowerCase()}.\n\n${input.notes ? `Specifically addressing: "${input.notes.slice(0, 120)}".\n\n` : ""}Would Tuesday or Thursday work for a focused 15-minute review, or should I send over the 1-page benchmark first?\n\nBest regards,\nGrowth Team`;

  return { subject, body, provider: "open-heuristic-fallback" };
}

export async function aiGenerateMarketingContent(input: {
  contentType: string;
  channel: string;
  topic: string;
  audience: string;
  brandVoice: string;
  vertical: string;
}): Promise<{
  title: string;
  hook: string;
  body: string;
  cta: string;
  keywords: string[];
  provider: AiProviderKind;
}> {
  const groq = await callGroqJson<{
    title?: string;
    hook?: string;
    body?: string;
    cta?: string;
    keywords?: string[];
  }>(
    "You are a senior B2B Content Marketing Strategist. Generate publication-ready marketing content aligned with the requested channel and brand voice. Return strict JSON: { title, hook, body, cta, keywords: string[] }.",
    JSON.stringify(input)
  );

  if (groq?.title && groq?.body) {
    return {
      title: String(groq.title).slice(0, 140),
      hook: String(groq.hook ?? "").slice(0, 260),
      body: String(groq.body).slice(0, 4000),
      cta: String(groq.cta ?? "Book a live walkthrough →").slice(0, 180),
      keywords: Array.isArray(groq.keywords)
        ? groq.keywords.map(String).slice(0, 6)
        : [input.vertical, "AI Growth", "Lead Automation"],
      provider: "groq-llama-3.3-70b",
    };
  }

  return {
    title: `${input.topic}: How ${input.vertical} Teams Turn Raw Leads Into Predictable Revenue`,
    hook: `Most ${input.vertical} teams don't have a lead volume problem—they have a 48-hour follow-up leakage problem.`,
    body: `### Why ${input.audience} Are Rebuilding Their Growth Stack\n\n1. **Unified Signal Capture:** Consolidate inbound web forms, LinkedIn conversations, paid ads, and CSV lists into a single deduplicated source of truth.\n2. **Explainable AI Qualification:** Replace guesswork with transparent 0–100 lead scoring that routes decision-makers to sales the moment intent spikes.\n3. **Human-in-the-Loop Execution:** Draft hyper-relevant follow-ups and ${input.channel} campaigns with open-source LLMs while keeping every brand-critical publish decision under team approval.\n\n**Voice:** ${input.brandVoice} · **Channel:** ${input.channel.toUpperCase()}`,
    cta: `Comment "PLAYBOOK" or visit our ${input.vertical} workspace to run a 7-day pilot →`,
    keywords: [input.vertical, input.topic.split(" ").slice(0, 2).join(" "), "AI Lead Scoring", "Marketing Automation"],
    provider: "open-heuristic-fallback",
  };
}

export async function aiGenerateCampaignBlueprint(input: {
  name: string;
  productSummary: string;
  icp: string;
  vertical: string;
  goal: string;
  budgetInr: number;
  channels: string[];
}): Promise<{
  positioningHook: string;
  adVariants: Array<{ channel: string; headline: string; primaryText: string; cta: string }>;
  emailSequence: Array<{ day: number; subject: string; goal: string; outline: string }>;
  channelSplit: Array<{ channel: string; percent: number; budgetInr: number }>;
  kpis: { targetLeads: number; targetCplInr: number; projectedRoas: number };
  provider: AiProviderKind;
}> {
  const groq = await callGroqJson<{
    positioningHook?: string;
    adVariants?: Array<{ channel: string; headline: string; primaryText: string; cta: string }>;
    emailSequence?: Array<{ day: number; subject: string; goal: string; outline: string }>;
    channelSplit?: Array<{ channel: string; percent: number; budgetInr: number }>;
    kpis?: { targetLeads: number; targetCplInr: number; projectedRoas: number };
  }>(
    "You are a Performance Marketing & Growth Architect for Indian & global startups. Return strict JSON with keys: positioningHook (string), adVariants (array of 3 objects: {channel, headline, primaryText, cta}), emailSequence (array of 3 objects: {day, subject, goal, outline}), channelSplit (array matching requested channels summing to 100 percent with budgetInr), kpis ({targetLeads, targetCplInr, projectedRoas}).",
    JSON.stringify(input)
  );

  if (groq?.positioningHook && Array.isArray(groq.adVariants) && groq.adVariants.length > 0) {
    return {
      positioningHook: String(groq.positioningHook).slice(0, 280),
      adVariants: groq.adVariants.slice(0, 4),
      emailSequence: Array.isArray(groq.emailSequence) ? groq.emailSequence.slice(0, 4) : [],
      channelSplit: Array.isArray(groq.channelSplit) ? groq.channelSplit : [],
      kpis: {
        targetLeads: Number(groq.kpis?.targetLeads) || Math.max(25, Math.round(input.budgetInr / 650)),
        targetCplInr: Number(groq.kpis?.targetCplInr) || 650,
        projectedRoas: Number(groq.kpis?.projectedRoas) || 3.8,
      },
      provider: "groq-llama-3.3-70b",
    };
  }

  const chans = input.channels.length > 0 ? input.channels : ["LinkedIn", "Email", "Google Ads"];
  const evenPct = Math.floor(100 / chans.length);
  const channelSplit = chans.map((ch, idx) => {
    const pct = idx === 0 ? 100 - evenPct * (chans.length - 1) : evenPct;
    return { channel: ch, percent: pct, budgetInr: Math.round((input.budgetInr * pct) / 100) };
  });
  const targetCplInr = input.vertical === "FinTech" ? 850 : 580;
  const targetLeads = Math.max(20, Math.round(input.budgetInr / targetCplInr));

  return {
    positioningHook: `Turn ${input.vertical} inbound interest into qualified pipeline for ${input.icp} — automated scoring, human-approved outreach.`,
    adVariants: [
      {
        channel: chans[0] || "LinkedIn",
        headline: `Stop losing ${input.vertical} leads to slow follow-ups`,
        primaryText: `${input.productSummary.slice(0, 140)} Built specifically for ${input.icp} targeting ${input.goal}.`,
        cta: "See Live Demo",
      },
      {
        channel: chans[1] || "Email",
        headline: `3x faster lead qualification for ${input.icp}`,
        primaryText: `Score every inbound lead transparently (0–100), auto-trigger 2h SLA handoffs, and ship brand-safe campaigns from one workspace.`,
        cta: "Start Free Pilot",
      },
      {
        channel: chans[2] || chans[0] || "Google Ads",
        headline: `AI Growth & Revenue OS for ${input.vertical}`,
        primaryText: `Deduplicated inbox + explainable AI scoring + campaign analytics with full DPDP/GDPR audit controls.`,
        cta: "Calculate ROI",
      },
    ],
    emailSequence: [
      {
        day: 1,
        subject: `How top ${input.vertical} teams automate lead-to-revenue`,
        goal: "Problem awareness + benchmark hook",
        outline: `Share 2-minute breakdown of lead leakage & SLA gaps for ${input.icp}.`,
      },
      {
        day: 4,
        subject: `Case study: 41% faster qualification with human-in-the-loop AI`,
        goal: "Social proof & trust",
        outline: `Highlight verified proof metrics, DPDP privacy controls, and approval workflows.`,
      },
      {
        day: 8,
        subject: `Quick 15-min ${input.name} workflow audit?`,
        goal: "Direct demo conversion",
        outline: `Offer personalized scoring review on 20 sample leads from their current pipeline.`,
      },
    ],
    channelSplit,
    kpis: {
      targetLeads,
      targetCplInr,
      projectedRoas: 4.1,
    },
    provider: "open-heuristic-fallback",
  };
}
