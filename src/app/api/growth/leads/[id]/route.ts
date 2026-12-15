import { NextResponse } from "next/server";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import GrowthLead from "@/models/GrowthLead";
import { evaluateLeadSla, LEAD_STAGES, scoreLeadDeterministic } from "@/lib/growthScoring";
import { aiExplainLeadScore } from "@/lib/growthAiCore";
import { WORKSPACE_TYPES, type WorkspaceType } from "@/lib/workspaceRbac";
import {
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

/**
 * PATCH /api/growth/leads/[id]
 * Supports:
 * - stage / owner / dealValueInr / tags updates
 * - action="rescore" (runs Groq Llama 3.3 70B qualification + threshold sales handoff)
 * - action="log_engagement" (records interaction on unified timeline & boosts intent score)
 * - action="privacy_update" (DPDP / GDPR consent toggle or Do-Not-Contact suppression)
 * - action="dpdp_erase" (irreversibly anonymizes PII while preserving aggregate analytics)
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { id } = await context.params;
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
      requiredPermission: "projects:edit",
      auditAction: `growth:lead:${body.action || "update"}`,
    });

    await dbConnect();
    const lead = await GrowthLead.findOne({ _id: id, workspaceType, workspaceId });
    if (!lead) {
      return NextResponse.json({ message: "Lead not found in this workspace." }, { status: 404 });
    }

    const now = new Date();
    const action = String(body.action || "update");

    if (action === "dpdp_erase") {
      lead.fullName = "Erased Contact (DPDP/GDPR)";
      lead.email = `erased-${String(lead._id).slice(-8)}@redacted.invalid`;
      lead.phone = "";
      lead.notes = "Personal data erased per DPDP/GDPR request.";
      lead.consentStatus = "revoked";
      lead.doNotContact = true;
      lead.erasedAt = now;
      lead.score = 0;
      lead.grade = "nurture";
      lead.timeline.unshift({
        id: crypto.randomBytes(4).toString("hex"),
        type: "privacy_updated",
        summary: "DPDP / GDPR right-to-erasure executed — PII anonymized",
        actorName: session.name,
        createdAt: now,
      });
      await lead.save();

      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        action: "growth:lead:dpdp_erased",
        resourceType: "lead",
        resourceId: String(lead._id),
      });

      return NextResponse.json({ ok: true, lead: JSON.parse(JSON.stringify(lead)) });
    }

    if (action === "privacy_update") {
      if (body.consentStatus && ["granted", "pending", "revoked"].includes(body.consentStatus)) {
        lead.consentStatus = body.consentStatus;
      }
      if (typeof body.doNotContact === "boolean") {
        lead.doNotContact = body.doNotContact;
      }
      if (lead.consentStatus === "revoked" || lead.doNotContact) {
        lead.score = Math.min(lead.score, 15);
        lead.grade = "nurture";
      }
      lead.timeline.unshift({
        id: crypto.randomBytes(4).toString("hex"),
        type: "privacy_updated",
        summary: `Privacy controls updated (consent: ${lead.consentStatus}, DNC: ${lead.doNotContact ? "ON" : "OFF"})`,
        actorName: session.name,
        createdAt: now,
      });
      await lead.save();

      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        action: "growth:lead:privacy_updated",
        resourceType: "lead",
        resourceId: String(lead._id),
        metadata: { consentStatus: lead.consentStatus, doNotContact: lead.doNotContact },
      });

      return NextResponse.json({ ok: true, lead: JSON.parse(JSON.stringify(lead)) });
    }

    if (action === "log_engagement") {
      const note = String(body.summary || "Clicked campaign link & viewed pricing page").trim();
      lead.engagementCount = (lead.engagementCount || 0) + 1;
      lead.lastActivityAt = now;
      if (!lead.firstResponseAt) lead.firstResponseAt = now;

      const { scoring } = scoreLeadDeterministic(
        {
          fullName: lead.fullName,
          email: lead.email,
          phone: lead.phone,
          company: lead.company,
          roleTitle: lead.roleTitle,
          vertical: lead.vertical,
          techStack: lead.techStack,
          source: lead.source,
          tags: lead.tags,
          notes: lead.notes,
          engagementCount: lead.engagementCount,
          consentStatus: lead.consentStatus,
          doNotContact: lead.doNotContact,
          lastActivityAt: now,
          handoffThreshold: lead.handoffThreshold,
        },
        now
      );
      lead.score = scoring.score;
      lead.grade = scoring.grade;
      lead.scoreBreakdown = scoring.breakdown;
      lead.scoreFactors = scoring.factors;
      lead.timeline.unshift({
        id: crypto.randomBytes(4).toString("hex"),
        type: "content_engaged",
        summary: `${note} (score updated to ${scoring.score})`,
        actorName: session.name,
        createdAt: now,
      });
      if (scoring.shouldHandoffToSales && !lead.handedOffAt) {
        lead.stage = "sales_handoff";
        lead.handedOffAt = now;
        lead.timeline.unshift({
          id: crypto.randomBytes(4).toString("hex"),
          type: "handoff",
          summary: `Score crossed ${lead.handoffThreshold} — auto-handed off to Sales`,
          actorName: "AI Core",
          createdAt: now,
        });
      }
      await lead.save();
      return NextResponse.json({ ok: true, lead: JSON.parse(JSON.stringify(lead)) });
    }

    if (action === "rescore") {
      const { enrichment, scoring } = scoreLeadDeterministic(
        {
          fullName: lead.fullName,
          email: lead.email,
          phone: lead.phone,
          company: lead.company,
          roleTitle: lead.roleTitle,
          vertical: lead.vertical,
          techStack: lead.techStack,
          source: lead.source,
          tags: lead.tags,
          notes: lead.notes,
          engagementCount: lead.engagementCount,
          consentStatus: lead.consentStatus,
          doNotContact: lead.doNotContact,
          lastActivityAt: lead.lastActivityAt,
          handoffThreshold: lead.handoffThreshold,
        },
        now
      );

      const ai = await aiExplainLeadScore({
        fullName: lead.fullName,
        company: enrichment.inferredCompany,
        roleTitle: lead.roleTitle,
        vertical: enrichment.inferredVertical,
        source: lead.source,
        score: scoring.score,
        grade: scoring.grade,
        factors: scoring.factors,
        notes: lead.notes,
      });

      lead.score = scoring.score;
      lead.grade = scoring.grade;
      lead.scoreBreakdown = scoring.breakdown;
      lead.scoreFactors = scoring.factors;
      lead.aiRationale = ai.aiRationale;
      lead.recommendedAction = ai.recommendedAction;
      lead.aiProvider = ai.provider;
      lead.slaDueAt = new Date(
        evaluateLeadSla({ grade: scoring.grade, createdAt: lead.createdAt, now }).slaDueAt
      );
      lead.timeline.unshift({
        id: crypto.randomBytes(4).toString("hex"),
        type: "scored",
        summary: `Re-scored ${scoring.score}/100 (${scoring.grade.toUpperCase()}) via ${ai.provider}`,
        actorName: session.name,
        createdAt: now,
      });
      await lead.save();

      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        action: "growth:lead:rescored",
        resourceType: "lead",
        resourceId: String(lead._id),
        metadata: { score: scoring.score, provider: ai.provider },
      });

      return NextResponse.json({ ok: true, lead: JSON.parse(JSON.stringify(lead)) });
    }

    // General stage / owner / dealValue update
    if (body.stage && (LEAD_STAGES as readonly string[]).includes(body.stage)) {
      const prevStage = lead.stage;
      lead.stage = body.stage;
      if (body.stage === "sales_handoff" && !lead.handedOffAt) {
        lead.handedOffAt = now;
      }
      if (!lead.firstResponseAt && body.stage !== "new") {
        lead.firstResponseAt = now;
      }
      lead.timeline.unshift({
        id: crypto.randomBytes(4).toString("hex"),
        type: body.stage === "sales_handoff" ? "handoff" : "stage_changed",
        summary: `Stage moved ${prevStage} → ${body.stage}`,
        actorName: session.name,
        createdAt: now,
      });
    }
    if (typeof body.dealValueInr === "number" && body.dealValueInr >= 0) {
      lead.dealValueInr = body.dealValueInr;
    }
    if (typeof body.notes === "string") lead.notes = body.notes.slice(0, 800);
    lead.lastActivityAt = now;
    await lead.save();

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      action: "growth:lead:updated",
      resourceType: "lead",
      resourceId: String(lead._id),
      metadata: { stage: lead.stage, dealValueInr: lead.dealValueInr },
    });

    return NextResponse.json({ ok: true, lead: JSON.parse(JSON.stringify(lead)) });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Lead update failed";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
