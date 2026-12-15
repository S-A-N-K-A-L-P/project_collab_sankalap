import { NextResponse } from "next/server";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import GrowthFollowUp from "@/models/GrowthFollowUp";
import GrowthLead from "@/models/GrowthLead";
import { aiGenerateFollowUpDraft } from "@/lib/growthAiCore";
import { WORKSPACE_TYPES, type WorkspaceType } from "@/lib/workspaceRbac";
import {
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

/** GET /api/growth/followups — Human-in-the-loop follow-up approval queue */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const { searchParams } = new URL(req.url);
    const rawType = searchParams.get("workspaceType") || "venture";
    const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as WorkspaceType)
      : "venture";
    const workspaceId = (searchParams.get("workspaceId") || "").trim();
    if (!workspaceId) {
      return NextResponse.json({ message: "workspaceId is required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "projects:read",
    });

    await dbConnect();
    const followups = await GrowthFollowUp.find({ workspaceType, workspaceId })
      .sort({ createdAt: -1 })
      .limit(80)
      .lean();

    return NextResponse.json({ followups: JSON.parse(JSON.stringify(followups)) });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/** POST /api/growth/followups — Generate AI follow-up draft (always enters pending_approval) */
export async function POST(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const rawType = String(body.workspaceType || "venture");
    const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as WorkspaceType)
      : "venture";
    const workspaceId = String(body.workspaceId || "").trim();
    const leadId = String(body.leadId || "").trim();
    if (!workspaceId || !leadId) {
      return NextResponse.json({ message: "workspaceId and leadId are required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "projects:create",
      auditAction: "growth:followup:draft",
    });

    await dbConnect();
    const lead = await GrowthLead.findOne({ _id: leadId, workspaceType, workspaceId });
    if (!lead) {
      return NextResponse.json({ message: "Lead not found in workspace." }, { status: 404 });
    }
    if (lead.doNotContact || lead.consentStatus === "revoked") {
      return NextResponse.json(
        { message: "Outreach blocked: lead has revoked consent or enabled Do-Not-Contact (DPDP/GDPR)." },
        { status: 403 }
      );
    }

    const channel = (["email", "linkedin", "whatsapp"].includes(body.channel)
      ? body.channel
      : "email") as "email" | "linkedin" | "whatsapp";
    const tone = String(body.tone || "Consultative").slice(0, 40);
    const objective = String(body.objective || "Book 15-min discovery walkthrough").slice(0, 120);

    const draft = await aiGenerateFollowUpDraft({
      leadName: lead.fullName,
      company: lead.company || "their team",
      roleTitle: lead.roleTitle || "",
      vertical: lead.vertical || "AI & SaaS",
      score: lead.score || 50,
      channel,
      tone,
      objective,
      notes: lead.notes || "",
    });

    const created = await GrowthFollowUp.create({
      workspaceType,
      workspaceId,
      leadId: lead._id,
      leadName: lead.fullName,
      leadEmail: lead.email,
      channel,
      tone,
      objective,
      subject: draft.subject,
      body: draft.body,
      status: "pending_approval",
      scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
      createdBy: session.id,
      aiProvider: draft.provider,
    });

    lead.timeline.unshift({
      id: crypto.randomBytes(4).toString("hex"),
      type: "followup_drafted",
      summary: `AI drafted ${channel} follow-up (${draft.provider}) — awaiting human approval`,
      actorName: session.name,
      createdAt: new Date(),
    });
    await lead.save();

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      action: "growth:followup:drafted",
      resourceType: "followup",
      resourceId: String(created._id),
      metadata: { channel, aiProvider: draft.provider, leadId },
    });

    return NextResponse.json({ ok: true, followup: JSON.parse(JSON.stringify(created)) }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not generate follow-up";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}

/** PATCH /api/growth/followups — Human-in-the-loop edit, approve, send, or reject */
export async function PATCH(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const rawType = String(body.workspaceType || "venture");
    const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as WorkspaceType)
      : "venture";
    const workspaceId = String(body.workspaceId || "").trim();
    const followupId = String(body.followupId || "").trim();
    if (!workspaceId || !followupId) {
      return NextResponse.json({ message: "workspaceId and followupId are required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "projects:edit",
      auditAction: `growth:followup:${body.status || "edit"}`,
    });

    await dbConnect();
    const item = await GrowthFollowUp.findOne({ _id: followupId, workspaceType, workspaceId });
    if (!item) {
      return NextResponse.json({ message: "Follow-up draft not found." }, { status: 404 });
    }

    const now = new Date();
    if (typeof body.subject === "string") item.subject = body.subject.slice(0, 160);
    if (typeof body.body === "string") item.body = body.body.slice(0, 2400);

    if (body.status && ["pending_approval", "approved", "sent", "rejected"].includes(body.status)) {
      item.status = body.status;
      if (body.status === "approved") {
        item.approvedBy = session.id;
        item.approvedAt = now;
      }
      if (body.status === "sent") {
        if (!item.approvedBy) {
          item.approvedBy = session.id;
          item.approvedAt = now;
        }
        item.sentAt = now;
      }
    }
    await item.save();

    if (body.status === "approved" || body.status === "sent") {
      const lead = await GrowthLead.findById(item.leadId);
      if (lead) {
        if (!lead.firstResponseAt && body.status === "sent") lead.firstResponseAt = now;
        lead.lastActivityAt = now;
        lead.timeline.unshift({
          id: crypto.randomBytes(4).toString("hex"),
          type: body.status === "sent" ? "followup_sent" : "followup_approved",
          summary:
            body.status === "sent"
              ? `Approved ${item.channel} follow-up dispatched (SLA response logged)`
              : `Human reviewer approved ${item.channel} follow-up draft`,
          actorName: session.name,
          createdAt: now,
        });
        await lead.save();
      }
    }

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      action: `growth:followup:${item.status}`,
      resourceType: "followup",
      resourceId: String(item._id),
      metadata: { channel: item.channel, leadId: String(item.leadId) },
    });

    return NextResponse.json({ ok: true, followup: JSON.parse(JSON.stringify(item)) });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not update follow-up";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
