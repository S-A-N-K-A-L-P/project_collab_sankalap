import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import GrowthCampaign from "@/models/GrowthCampaign";
import { aiGenerateCampaignBlueprint } from "@/lib/growthAiCore";
import { WORKSPACE_TYPES, type WorkspaceType } from "@/lib/workspaceRbac";
import {
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

/** GET /api/growth/campaigns — Lists workspace marketing campaigns */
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
    const campaigns = await GrowthCampaign.find({ workspaceType, workspaceId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({ campaigns: JSON.parse(JSON.stringify(campaigns)) });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/** POST /api/growth/campaigns — Generate full multi-channel AI campaign blueprint */
export async function POST(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const rawType = String(body.workspaceType || "venture");
    const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as WorkspaceType)
      : "venture";
    const workspaceId = String(body.workspaceId || "").trim();
    const name = String(body.name || "").trim();
    if (!workspaceId || !name) {
      return NextResponse.json({ message: "workspaceId and campaign name are required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "projects:create",
      auditAction: "growth:campaign:generate",
    });

    await dbConnect();
    const vertical = String(body.vertical || "AI & SaaS").slice(0, 60);
    const icp = String(body.icp || "Indian B2B Startup Founders & RevOps Leads").slice(0, 180);
    const productSummary = String(
      body.productSummary || "AI-powered lead scoring, follow-up automation, and content growth OS."
    ).slice(0, 400);
    const goal = String(body.goal || "Qualified Demo Pipeline").slice(0, 120);
    const budgetInr = Math.max(5000, Number(body.budgetInr) || 75000);
    const channels = Array.isArray(body.channels) && body.channels.length
      ? body.channels.map(String)
      : ["LinkedIn", "Email", "Google Ads"];

    const blueprint = await aiGenerateCampaignBlueprint({
      name,
      productSummary,
      icp,
      vertical,
      goal,
      budgetInr,
      channels,
    });

    const created = await GrowthCampaign.create({
      workspaceType,
      workspaceId,
      name,
      vertical,
      icp,
      productSummary,
      goal,
      budgetInr,
      channels,
      status: "draft",
      positioningHook: blueprint.positioningHook,
      adVariants: blueprint.adVariants,
      emailSequence: blueprint.emailSequence,
      channelSplit: blueprint.channelSplit,
      kpis: blueprint.kpis,
      actuals: { spendInr: 0, leadsGenerated: 0, revenueAttributedInr: 0 },
      createdBy: session.id,
      aiProvider: blueprint.provider,
    });

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      action: "growth:campaign:generated",
      resourceType: "campaign",
      resourceId: String(created._id),
      metadata: { name, budgetInr, aiProvider: blueprint.provider },
    });

    return NextResponse.json(
      { ok: true, campaign: JSON.parse(JSON.stringify(created)) },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not generate campaign";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}

/** PATCH /api/growth/campaigns — Human-in-the-loop campaign approval, activation, or pause */
export async function PATCH(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const rawType = String(body.workspaceType || "venture");
    const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as WorkspaceType)
      : "venture";
    const workspaceId = String(body.workspaceId || "").trim();
    const campaignId = String(body.campaignId || "").trim();
    if (!workspaceId || !campaignId) {
      return NextResponse.json({ message: "workspaceId and campaignId are required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "projects:edit",
      auditAction: `growth:campaign:${body.status || "update"}`,
    });

    await dbConnect();
    const campaign = await GrowthCampaign.findOne({ _id: campaignId, workspaceType, workspaceId });
    if (!campaign) {
      return NextResponse.json({ message: "Campaign not found." }, { status: 404 });
    }

    if (body.status && ["draft", "approved", "active", "paused", "completed"].includes(body.status)) {
      campaign.status = body.status;
      if (body.status === "approved" || body.status === "active") {
        campaign.approvedBy = session.id;
        campaign.approvedAt = new Date();
      }
    }
    await campaign.save();

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      action: `growth:campaign:${campaign.status}`,
      resourceType: "campaign",
      resourceId: String(campaign._id),
      metadata: { name: campaign.name },
    });

    return NextResponse.json({ ok: true, campaign: JSON.parse(JSON.stringify(campaign)) });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not update campaign";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
