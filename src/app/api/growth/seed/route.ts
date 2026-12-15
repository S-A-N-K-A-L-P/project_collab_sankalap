import { NextResponse } from "next/server";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import GrowthLead from "@/models/GrowthLead";
import GrowthFollowUp from "@/models/GrowthFollowUp";
import GrowthContentItem from "@/models/GrowthContentItem";
import GrowthCampaign from "@/models/GrowthCampaign";
import { evaluateLeadSla, scoreLeadDeterministic, type LeadSource } from "@/lib/growthScoring";
import { WORKSPACE_TYPES, type WorkspaceType } from "@/lib/workspaceRbac";
import {
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

/**
 * POST /api/growth/seed
 * Idempotently populates realistic Indian B2B/SaaS sample leads, follow-up drafts,
 * social calendar posts, and active campaigns so users/judges can explore the full
 * Lead Ingestion → AI Scoring → Follow-up → Content → Campaign → Analytics feedback loop.
 */
export async function POST(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const rawType = String(body.workspaceType || "venture");
    const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as WorkspaceType)
      : "venture";
    const workspaceId = String(body.workspaceId || "").trim();
    if (!workspaceId) {
      return NextResponse.json({ message: "workspaceId is required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "projects:create",
      auditAction: "growth:workspace:seed_demo",
    });

    await dbConnect();
    const existingCount = await GrowthLead.countDocuments({ workspaceType, workspaceId });
    if (existingCount > 0) {
      return NextResponse.json({
        ok: true,
        alreadySeeded: true,
        message: "Workspace already contains growth data.",
      });
    }

    const now = new Date();
    const sampleLeads: Array<{
      fullName: string;
      email: string;
      company: string;
      roleTitle: string;
      vertical: string;
      source: LeadSource;
      stage: string;
      dealValueInr: number;
      engagementCount: number;
      notes: string;
      techStack: string[];
      hoursAgo: number;
      responded: boolean;
    }> = [
      {
        fullName: "Riya Malhotra",
        email: "riya@finscale.in",
        company: "FinScale Technologies",
        roleTitle: "Co-Founder & CTO",
        vertical: "FinTech",
        source: "web_form",
        stage: "sales_handoff",
        dealValueInr: 420000,
        engagementCount: 4,
        notes: "Requested enterprise pricing and 14-day pilot demo for Razorpay + Next.js stack.",
        techStack: ["Next.js", "Razorpay", "AWS/Cloud"],
        hoursAgo: 1,
        responded: false,
      },
      {
        fullName: "Siddharth Verma",
        email: "siddharth@edupulse.co",
        company: "EduPulse Learning",
        roleTitle: "VP Growth",
        vertical: "EdTech",
        source: "linkedin",
        stage: "proposal",
        dealValueInr: 280000,
        engagementCount: 3,
        notes: "Evaluating AI lead scoring + WhatsApp follow-up automation for 12k monthly student leads.",
        techStack: ["HubSpot", "React", "AI/LLM"],
        hoursAgo: 6,
        responded: true,
      },
      {
        fullName: "Ananya Iyer",
        email: "ananya@kisanflow.in",
        company: "KisanFlow AgriTech",
        roleTitle: "Head of Revenue Operations",
        vertical: "AgriTech",
        source: "referral",
        stage: "won",
        dealValueInr: 360000,
        engagementCount: 5,
        notes: "Signed annual plan after 7-day lead enrichment sprint.",
        techStack: ["Salesforce", "Node.js"],
        hoursAgo: 32,
        responded: true,
      },
      {
        fullName: "Karan Mehta",
        email: "karan@pulsecloud.ai",
        company: "PulseCloud AI",
        roleTitle: "Founder & CEO",
        vertical: "AI & SaaS",
        source: "web_form",
        stage: "sales_handoff",
        dealValueInr: 540000,
        engagementCount: 3,
        notes: "Urgent demo request — migrating 4,000 leads from spreadsheets to unified AI inbox.",
        techStack: ["Python", "AI/LLM", "Next.js"],
        hoursAgo: 3,
        responded: false,
      },
      {
        fullName: "Neha Kulkarni",
        email: "neha@gridspark.ev",
        company: "GridSpark Mobility",
        roleTitle: "Marketing Manager",
        vertical: "Climate & EV",
        source: "ads",
        stage: "qualified",
        dealValueInr: 180000,
        engagementCount: 2,
        notes: "Downloaded EV fleet B2B campaign ROI benchmark.",
        techStack: ["HubSpot", "AWS/Cloud"],
        hoursAgo: 14,
        responded: true,
      },
      {
        fullName: "Vikramaditya Rao",
        email: "vikram@medibridge.health",
        company: "MediBridge Clinics",
        roleTitle: "Director of Operations",
        vertical: "HealthTech",
        source: "email",
        stage: "enriched",
        dealValueInr: 240000,
        engagementCount: 1,
        notes: "Needs strict DPDP consent tracking and audit logs for patient outreach.",
        techStack: ["AWS/Cloud", "React"],
        hoursAgo: 19,
        responded: false,
      },
      {
        fullName: "Divya Nair",
        email: "divya.nair@gmail.com",
        company: "NourishCraft D2C",
        roleTitle: "Brand Strategist",
        vertical: "Consumer & D2C",
        source: "csv",
        stage: "new",
        dealValueInr: 95000,
        engagementCount: 1,
        notes: "Imported from Bengaluru D2C summit CSV attendee list.",
        techStack: ["Shopify"],
        hoursAgo: 28,
        responded: false,
      },
    ];

    const createdLeads: Array<{ _id: unknown; fullName: string; email: string }> = [];

    for (const item of sampleLeads) {
      const createdAt = new Date(now.getTime() - item.hoursAgo * 3_600_000);
      const { enrichment, scoring } = scoreLeadDeterministic(
        {
          ...item,
          consentStatus: "granted",
          lastActivityAt: createdAt,
        },
        now
      );
      const sla = evaluateLeadSla({
        grade: scoring.grade,
        createdAt,
        firstResponseAt: item.responded ? new Date(createdAt.getTime() + 45 * 60_000) : null,
        now,
      });

      const doc = await GrowthLead.create({
        workspaceType,
        workspaceId,
        fullName: item.fullName,
        email: enrichment.normalizedEmail,
        company: item.company,
        companyDomain: enrichment.companyDomain,
        roleTitle: item.roleTitle,
        seniorityTier: enrichment.seniorityTier,
        vertical: item.vertical,
        techStack: enrichment.inferredTechStack,
        source: item.source,
        sourcesHistory: [item.source],
        tags: enrichment.autoTags,
        notes: item.notes,
        stage: item.stage,
        ownerUserId: session.id,
        ownerName: session.name,
        score: scoring.score,
        grade: scoring.grade,
        scoreBreakdown: scoring.breakdown,
        scoreFactors: scoring.factors,
        aiRationale: `${item.fullName} (${item.roleTitle} at ${item.company}) scored ${scoring.score}/100 in ${item.vertical}. ${scoring.factors[0] || ""}`,
        recommendedAction: scoring.recommendedAction,
        handoffThreshold: 75,
        handedOffAt: ["sales_handoff", "proposal", "won"].includes(item.stage) ? createdAt : null,
        slaDueAt: new Date(sla.slaDueAt),
        firstResponseAt: item.responded ? new Date(createdAt.getTime() + 45 * 60_000) : null,
        engagementCount: item.engagementCount,
        dealValueInr: item.dealValueInr,
        consentStatus: "granted",
        consentSource: `${item.source}_opt_in`,
        lastActivityAt: createdAt,
        createdAt,
        timeline: [
          {
            id: crypto.randomBytes(4).toString("hex"),
            type: "scored",
            summary: `AI scored ${scoring.score}/100 (${scoring.grade.toUpperCase()}) with explainable factors`,
            actorName: "AI Core",
            createdAt,
          },
          {
            id: crypto.randomBytes(4).toString("hex"),
            type: "ingested",
            summary: `Ingested from ${item.source.replace("_", " ")} & auto-enriched company + tech stack`,
            actorName: session.name,
            createdAt,
          },
        ],
      });
      createdLeads.push({ _id: doc._id, fullName: doc.fullName, email: doc.email });
    }

    // Seed Human-in-the-Loop Follow-Up Drafts
    await GrowthFollowUp.insertMany([
      {
        workspaceType,
        workspaceId,
        leadId: createdLeads[0]._id,
        leadName: createdLeads[0].fullName,
        leadEmail: createdLeads[0].email,
        channel: "email",
        tone: "Executive",
        objective: "Confirm 14-day FinTech pilot scope",
        subject: "FinScale × AI Lead-to-Revenue 14-day pilot walkthrough",
        body: "Hi Riya,\n\nSaw your enterprise pilot note for FinScale's Next.js + Razorpay growth stack. We've pre-configured a deduplicated FinTech lead inbox with DPDP consent logging and automated 2-hour SLA routing.\n\nWould tomorrow at 4 PM IST work for a focused 15-min technical demo?\n\nBest,\nGrowth Team",
        status: "pending_approval",
        createdBy: session.id,
        aiProvider: "open-heuristic-fallback",
      },
      {
        workspaceType,
        workspaceId,
        leadId: createdLeads[3]._id,
        leadName: createdLeads[3].fullName,
        leadEmail: createdLeads[3].email,
        channel: "linkedin",
        tone: "Consultative",
        objective: "CSV migration + live AI scoring demo",
        subject: "Migrating PulseCloud's 4,000 leads to AI scoring",
        body: "Hi Karan — saw you're moving 4,000 spreadsheet leads into a unified growth OS. Happy to run a free deduplication & Llama 3.3 scoring pass on 100 sample rows so you can see the exact MQL lift before switching.",
        status: "pending_approval",
        createdBy: session.id,
        aiProvider: "open-heuristic-fallback",
      },
    ]);

    // Seed Content Studio + Social Media Planner Items
    await GrowthContentItem.insertMany([
      {
        workspaceType,
        workspaceId,
        title: "Why 68% of B2B Leads Go Cold Before Hour 4 (And How AI SLA Timers Fix It)",
        contentType: "linkedin_post",
        channel: "linkedin",
        hook: "You don't need more ad spend—you need faster qualification on the leads already in your inbox.",
        body: "Across 40+ Indian B2B teams, the #1 revenue leak is slow lead routing. Combining multi-source deduplication, transparent 0–100 AI scoring, and human-approved follow-ups lifts demo show rates by 2.4x.",
        cta: "Try our live Lead-to-Revenue calculator →",
        keywords: ["AI Lead Scoring", "B2B Growth", "RevOps"],
        vertical: "AI & SaaS",
        status: "published",
        scheduledDate: new Date(now.getTime() - 2 * 86_400_000),
        metrics: { impressions: 8420, clicks: 412, leadsAttributed: 14 },
        createdBy: session.id,
        approvedBy: session.id,
        approvedAt: now,
      },
      {
        workspaceType,
        workspaceId,
        title: "DPDP-Ready Marketing Automation: Human-in-the-Loop Checklist for 2026",
        contentType: "blog",
        channel: "blog",
        hook: "Autonomous outreach without consent audit trails is a compliance time bomb.",
        body: "Learn how to keep open-source LLMs drafting high-converting follow-ups while enforcing explicit human approvals, consent state tracking, and one-click PII erasure.",
        cta: "Download the compliance playbook →",
        keywords: ["DPDP Compliance", "GDPR", "Open-Source LLM"],
        vertical: "FinTech",
        status: "scheduled",
        scheduledDate: new Date(now.getTime() + 1 * 86_400_000),
        metrics: { impressions: 0, clicks: 0, leadsAttributed: 0 },
        createdBy: session.id,
        approvedBy: session.id,
        approvedAt: now,
      },
      {
        workspaceType,
        workspaceId,
        title: "Thread: How We Replaced 5 Disconnected Marketing Tools With One Open-Source AI Core",
        contentType: "x_thread",
        channel: "x",
        hook: "1/ Startup teams burn ₹1.2L/mo gluing CRMs, copy tools, and schedulers together...",
        body: "2/ Here is the exact 6-stage feedback loop: Lead Ingestion → Explainable Scoring → Human-Approved Follow-ups → Content AI → Social Planner → Live Analytics.",
        cta: "Bookmark & share with a RevOps founder →",
        keywords: ["Startup Stack", "Open-Source AI", "Marketing OS"],
        vertical: "AI & SaaS",
        status: "in_review",
        scheduledDate: new Date(now.getTime() + 3 * 86_400_000),
        createdBy: session.id,
      },
    ]);

    // Seed Active Campaigns
    await GrowthCampaign.insertMany([
      {
        workspaceType,
        workspaceId,
        name: "Q4 FinTech & SaaS Inbound Accelerator",
        vertical: "FinTech",
        icp: "Series-A CTOs & VP Growth in Indian FinTech / SaaS",
        productSummary: "Unified AI lead inbox, Groq Llama 3.3 scoring, and human-approved follow-up engine.",
        goal: "Qualified Enterprise Pilots",
        budgetInr: 120000,
        channels: ["LinkedIn", "Email", "Google Ads"],
        status: "active",
        positioningHook: "Turn every FinTech demo inquiry into a 2-hour SLA revenue conversation.",
        adVariants: [
          {
            channel: "LinkedIn",
            headline: "Stop losing ₹5L deals to 48-hour follow-up delays",
            primaryText: "Deduplicate leads, score buying intent transparently (0–100), and approve AI follow-ups in one click.",
            cta: "Book 15-Min Demo",
          },
          {
            channel: "Google Ads",
            headline: "DPDP-Compliant AI Growth & Lead Scoring OS",
            primaryText: "Built on open-source LLMs with full workspace RBAC and audit logs.",
            cta: "Start Pilot",
          },
        ],
        emailSequence: [
          { day: 1, subject: "Cutting FinTech lead response time under 2 hours", goal: "Awareness", outline: "Share SLA leakage benchmark." },
          { day: 4, subject: "How KisanFlow hit 4.2x ROAS with AI scoring", goal: "Proof", outline: "Case study + live funnel chart." },
        ],
        channelSplit: [
          { channel: "LinkedIn", percent: 50, budgetInr: 60000 },
          { channel: "Google Ads", percent: 30, budgetInr: 36000 },
          { channel: "Email", percent: 20, budgetInr: 24000 },
        ],
        kpis: { targetLeads: 160, targetCplInr: 750, projectedRoas: 4.4 },
        actuals: { spendInr: 78000, leadsGenerated: 112, revenueAttributedInr: 360000 },
        createdBy: session.id,
        approvedBy: session.id,
        approvedAt: now,
      },
      {
        workspaceType,
        workspaceId,
        name: "Campus & EdTech Partner Outreach Sprint",
        vertical: "EdTech",
        icp: "EdTech Founders & Cohort Program Directors",
        productSummary: "AI content studio + automated social media planner + lead qualification.",
        goal: "Cohort Signups & Partnerships",
        budgetInr: 65000,
        channels: ["LinkedIn", "Instagram", "Email"],
        status: "active",
        positioningHook: "Generate a month of brand-safe EdTech campaigns in 10 minutes with human approvals.",
        adVariants: [
          {
            channel: "Instagram",
            headline: "One AI Workspace for Leads, Content & Analytics",
            primaryText: "From raw inquiry to enrolled cohort with zero spreadsheet chaos.",
            cta: "Explore Free",
          },
        ],
        emailSequence: [
          { day: 1, subject: "Automating cohort lead nurture without sounding robotic", goal: "Hook", outline: "Explain human-in-the-loop drafting." },
        ],
        channelSplit: [
          { channel: "LinkedIn", percent: 45, budgetInr: 29250 },
          { channel: "Instagram", percent: 35, budgetInr: 22750 },
          { channel: "Email", percent: 20, budgetInr: 13000 },
        ],
        kpis: { targetLeads: 130, targetCplInr: 500, projectedRoas: 3.9 },
        actuals: { spendInr: 41000, leadsGenerated: 86, revenueAttributedInr: 210000 },
        createdBy: session.id,
        approvedBy: session.id,
        approvedAt: now,
      },
    ]);

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      action: "growth:workspace:seeded_demo",
      resourceType: "workspace",
      resourceId: workspaceId,
      metadata: { leads: 7, followups: 2, content: 3, campaigns: 2 },
    });

    return NextResponse.json({ ok: true, seeded: true }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not seed workspace";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
