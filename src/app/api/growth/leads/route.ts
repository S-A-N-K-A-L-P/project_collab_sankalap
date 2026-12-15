import { NextResponse } from "next/server";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import GrowthLead from "@/models/GrowthLead";
import {
  evaluateLeadSla,
  LEAD_SOURCES,
  normalizeLeadEmail,
  parseAndDedupeLeadsCsv,
  scoreLeadDeterministic,
  type LeadSource,
} from "@/lib/growthScoring";
import { aiExplainLeadScore, getAiEngineMeta } from "@/lib/growthAiCore";
import { WORKSPACE_TYPES, type WorkspaceType } from "@/lib/workspaceRbac";
import {
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

function parseWorkspaceParams(searchParams: URLSearchParams) {
  const rawType = searchParams.get("workspaceType") || "venture";
  const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
    ? (rawType as WorkspaceType)
    : "venture";
  const workspaceId = (searchParams.get("workspaceId") || "").trim();
  return { workspaceType, workspaceId };
}

/**
 * GET /api/growth/leads?workspaceType=venture&workspaceId=...
 * Centralized multi-source lead inbox sorted by AI score, with live SLA calculations.
 */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const { searchParams } = new URL(req.url);
    const { workspaceType, workspaceId } = parseWorkspaceParams(searchParams);
    if (!workspaceId) {
      return NextResponse.json({ message: "workspaceId is required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "projects:read",
      auditAction: "growth:leads:read",
    });

    await dbConnect();
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const grade = (searchParams.get("grade") || "").trim();
    const stage = (searchParams.get("stage") || "").trim();
    const source = (searchParams.get("source") || "").trim();

    const filter: Record<string, unknown> = { workspaceType, workspaceId };
    if (grade && ["hot", "warm", "nurture"].includes(grade)) filter.grade = grade;
    if (stage) filter.stage = stage;
    if (source) filter.source = source;

    const rawLeads = await GrowthLead.find(filter)
      .sort({ score: -1, updatedAt: -1 })
      .limit(200)
      .lean<Array<Record<string, unknown>>>();

    const filtered = rawLeads
      .filter((l) => {
        if (!q) return true;
        const hay = [
          l.fullName,
          l.email,
          l.company,
          l.roleTitle,
          l.vertical,
          ...(Array.isArray(l.tags) ? l.tags : []),
          ...(Array.isArray(l.techStack) ? l.techStack : []),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      })
      .map((l) => ({
        ...l,
        _id: String(l._id),
        sla: evaluateLeadSla({
          grade: (String(l.grade || "nurture") as "hot" | "warm" | "nurture"),
          createdAt: (l.createdAt as Date) || new Date(),
          firstResponseAt: (l.firstResponseAt as Date | null) ?? null,
        }),
      }));

    return NextResponse.json({
      aiEngine: getAiEngineMeta(),
      total: filtered.length,
      leads: JSON.parse(JSON.stringify(filtered)),
    });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/**
 * POST /api/growth/leads
 * Supports single multi-source lead ingestion OR bulk CSV import (`csvText`),
 * with automatic deduplication, enrichment, Groq Llama 3.3 70B scoring, SLA timer,
 * and automatic sales hand-off when score >= threshold.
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
      auditAction: "growth:leads:ingest",
    });

    await dbConnect();
    const threshold = Math.max(40, Math.min(95, Number(body.handoffThreshold) || 75));

    // Bulk CSV Import Mode
    if (typeof body.csvText === "string" && body.csvText.trim()) {
      const parsed = parseAndDedupeLeadsCsv(body.csvText);
      if (parsed.leads.length === 0) {
        return NextResponse.json(
          { message: "No valid email rows found in CSV." },
          { status: 400 }
        );
      }

      let createdCount = 0;
      let mergedDuplicates = 0;
      let autoHandedOff = 0;

      for (const item of parsed.leads.slice(0, 100)) {
        const { enrichment, scoring } = scoreLeadDeterministic({
          ...item,
          handoffThreshold: threshold,
        });
        const now = new Date();
        const sla = evaluateLeadSla({ grade: scoring.grade, createdAt: now, now });

        const existing = await GrowthLead.findOne({
          workspaceType,
          workspaceId,
          email: enrichment.normalizedEmail,
        });

        if (existing) {
          mergedDuplicates += 1;
          existing.engagementCount = (existing.engagementCount || 0) + 1;
          existing.sourcesHistory = Array.from(
            new Set([...(existing.sourcesHistory || []), item.source])
          );
          existing.tags = Array.from(new Set([...(existing.tags || []), ...enrichment.autoTags]));
          existing.techStack = Array.from(
            new Set([...(existing.techStack || []), ...enrichment.inferredTechStack])
          );
          existing.timeline.unshift({
            id: crypto.randomBytes(4).toString("hex"),
            type: "ingested",
            summary: `Deduplicated & merged duplicate ${item.source} CSV record`,
            actorName: session.name,
            createdAt: now,
          });
          await existing.save();
          continue;
        }

        const stage = scoring.shouldHandoffToSales ? "sales_handoff" : "enriched";
        if (scoring.shouldHandoffToSales) autoHandedOff += 1;

        await GrowthLead.create({
          workspaceType,
          workspaceId,
          fullName: item.fullName,
          email: enrichment.normalizedEmail,
          company: enrichment.inferredCompany,
          companyDomain: enrichment.companyDomain,
          roleTitle: item.roleTitle || "",
          seniorityTier: enrichment.seniorityTier,
          vertical: enrichment.inferredVertical,
          techStack: enrichment.inferredTechStack,
          source: item.source,
          sourcesHistory: [item.source],
          tags: enrichment.autoTags,
          notes: item.notes || "",
          stage,
          ownerUserId: session.id,
          ownerName: session.name,
          score: scoring.score,
          grade: scoring.grade,
          scoreBreakdown: scoring.breakdown,
          scoreFactors: scoring.factors,
          aiRationale: `${item.fullName} at ${enrichment.inferredCompany} scored ${scoring.score}/100 (${scoring.grade}).`,
          recommendedAction: scoring.recommendedAction,
          handoffThreshold: threshold,
          handedOffAt: scoring.shouldHandoffToSales ? now : null,
          slaDueAt: new Date(sla.slaDueAt),
          consentStatus: "granted",
          consentSource: "csv_import",
          timeline: [
            {
              id: crypto.randomBytes(4).toString("hex"),
              type: "ingested",
              summary: `Ingested via CSV (${item.source}) & auto-enriched (${enrichment.inferredVertical})`,
              actorName: session.name,
              createdAt: now,
            },
            ...(scoring.shouldHandoffToSales
              ? [
                  {
                    id: crypto.randomBytes(4).toString("hex"),
                    type: "handoff",
                    summary: `Auto-handed off to Sales (score ${scoring.score} >= ${threshold})`,
                    actorName: "AI Core",
                    createdAt: now,
                  },
                ]
              : []),
          ],
        });
        createdCount += 1;
      }

      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        action: "growth:leads:csv_imported",
        resourceType: "lead_batch",
        metadata: {
          createdCount,
          mergedDuplicates: mergedDuplicates + parsed.duplicateEmailsInCsv,
          skippedInvalid: parsed.skippedInvalid,
          autoHandedOff,
        },
      });

      return NextResponse.json(
        {
          ok: true,
          summary: {
            createdCount,
            mergedDuplicates: mergedDuplicates + parsed.duplicateEmailsInCsv,
            skippedInvalid: parsed.skippedInvalid,
            autoHandedOff,
          },
        },
        { status: 201 }
      );
    }

    // Single Lead Ingestion with Deduplication + Groq Llama 3.3 70B Reasoning
    const fullName = String(body.fullName || "").trim();
    const email = normalizeLeadEmail(String(body.email || ""));
    if (!fullName || !email || !email.includes("@")) {
      return NextResponse.json(
        { message: "Valid fullName and email are required." },
        { status: 400 }
      );
    }
    const rawSource = String(body.source || "web_form");
    const source: LeadSource = (LEAD_SOURCES as readonly string[]).includes(rawSource)
      ? (rawSource as LeadSource)
      : "web_form";

    const tags = Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : String(body.tags || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

    const techStack = Array.isArray(body.techStack)
      ? body.techStack.map((t: unknown) => String(t).trim()).filter(Boolean)
      : String(body.techStack || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

    const leadInput = {
      fullName,
      email,
      phone: String(body.phone || "").trim(),
      company: String(body.company || "").trim(),
      roleTitle: String(body.roleTitle || "").trim(),
      vertical: String(body.vertical || "").trim(),
      techStack,
      source,
      tags,
      notes: String(body.notes || "").trim(),
      engagementCount: Number(body.engagementCount || 1),
      consentStatus: (body.consentStatus || "granted") as "granted" | "pending" | "revoked",
      handoffThreshold: threshold,
    };

    const { enrichment, scoring } = scoreLeadDeterministic(leadInput);
    const aiReasoning = await aiExplainLeadScore({
      fullName,
      company: enrichment.inferredCompany,
      roleTitle: leadInput.roleTitle,
      vertical: enrichment.inferredVertical,
      source,
      score: scoring.score,
      grade: scoring.grade,
      factors: scoring.factors,
      notes: leadInput.notes,
    });

    const now = new Date();
    const existing = await GrowthLead.findOne({ workspaceType, workspaceId, email });

    if (existing) {
      // Deduplicate: enrich & update existing record instead of duplicating
      existing.engagementCount = (existing.engagementCount || 0) + 1;
      existing.sourcesHistory = Array.from(new Set([...(existing.sourcesHistory || []), source]));
      existing.tags = Array.from(new Set([...(existing.tags || []), ...enrichment.autoTags]));
      existing.techStack = Array.from(
        new Set([...(existing.techStack || []), ...enrichment.inferredTechStack])
      );
      if (leadInput.notes) existing.notes = leadInput.notes;
      existing.score = Math.max(existing.score || 0, scoring.score);
      existing.grade = existing.score >= 75 ? "hot" : existing.score >= 50 ? "warm" : "nurture";
      existing.aiRationale = aiReasoning.aiRationale;
      existing.recommendedAction = aiReasoning.recommendedAction;
      existing.aiProvider = aiReasoning.provider;
      existing.lastActivityAt = now;
      existing.timeline.unshift({
        id: crypto.randomBytes(4).toString("hex"),
        type: "ingested",
        summary: `Deduplicated inbound touchpoint from ${source} — score refreshed to ${existing.score}`,
        actorName: session.name,
        createdAt: now,
      });
      await existing.save();

      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        action: "growth:lead:deduplicated",
        resourceType: "lead",
        resourceId: String(existing._id),
        metadata: { source, score: existing.score },
      });

      return NextResponse.json({
        ok: true,
        deduplicated: true,
        lead: JSON.parse(JSON.stringify(existing)),
      });
    }

    const sla = evaluateLeadSla({ grade: scoring.grade, createdAt: now, now });
    const stage = scoring.shouldHandoffToSales ? "sales_handoff" : "enriched";

    const created = await GrowthLead.create({
      workspaceType,
      workspaceId,
      fullName,
      email,
      phone: leadInput.phone,
      company: enrichment.inferredCompany,
      companyDomain: enrichment.companyDomain,
      roleTitle: leadInput.roleTitle,
      seniorityTier: enrichment.seniorityTier,
      vertical: enrichment.inferredVertical,
      techStack: enrichment.inferredTechStack,
      source,
      sourcesHistory: [source],
      tags: enrichment.autoTags,
      notes: leadInput.notes,
      stage,
      ownerUserId: session.id,
      ownerName: session.name,
      score: scoring.score,
      grade: scoring.grade,
      scoreBreakdown: scoring.breakdown,
      scoreFactors: scoring.factors,
      aiRationale: aiReasoning.aiRationale,
      recommendedAction: aiReasoning.recommendedAction,
      aiProvider: aiReasoning.provider,
      handoffThreshold: threshold,
      handedOffAt: scoring.shouldHandoffToSales ? now : null,
      slaDueAt: new Date(sla.slaDueAt),
      engagementCount: 1,
      dealValueInr: Number(body.dealValueInr || 0),
      consentStatus: leadInput.consentStatus,
      consentSource: `${source}_opt_in`,
      timeline: [
        {
          id: crypto.randomBytes(4).toString("hex"),
          type: "ingested",
          summary: `Lead ingested from ${source.replace("_", " ")} and enriched (${enrichment.inferredCompany} · ${enrichment.inferredVertical})`,
          actorName: session.name,
          createdAt: now,
        },
        {
          id: crypto.randomBytes(4).toString("hex"),
          type: "scored",
          summary: `AI scored ${scoring.score}/100 (${scoring.grade.toUpperCase()}) via ${aiReasoning.provider}`,
          actorName: "AI Core",
          createdAt: now,
        },
        ...(scoring.shouldHandoffToSales
          ? [
              {
                id: crypto.randomBytes(4).toString("hex"),
                type: "handoff",
                summary: `Threshold crossed (${scoring.score} >= ${threshold}) — auto-handed off to Sales with ${sla.slaHours}h SLA`,
                actorName: "AI Core",
                createdAt: now,
              },
            ]
          : []),
      ],
    });

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      action: scoring.shouldHandoffToSales ? "growth:lead:auto_handoff" : "growth:lead:created",
      resourceType: "lead",
      resourceId: String(created._id),
      metadata: { source, score: scoring.score, grade: scoring.grade, aiProvider: aiReasoning.provider },
    });

    return NextResponse.json(
      { ok: true, deduplicated: false, lead: JSON.parse(JSON.stringify(created)) },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not ingest lead";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
