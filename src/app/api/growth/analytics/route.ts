import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import GrowthLead from "@/models/GrowthLead";
import GrowthFollowUp from "@/models/GrowthFollowUp";
import GrowthContentItem from "@/models/GrowthContentItem";
import GrowthCampaign from "@/models/GrowthCampaign";
import AuditEvent from "@/models/AuditEvent";
import { evaluateLeadSla } from "@/lib/growthScoring";
import { getAiEngineMeta } from "@/lib/growthAiCore";
import { WORKSPACE_TYPES, type WorkspaceType } from "@/lib/workspaceRbac";
import {
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

/**
 * GET /api/growth/analytics?workspaceType=venture&workspaceId=...&format=json|csv
 * Strictly enforces Workspace RBAC:
 * - Reading dashboard requires `bi:read_metrics`
 * - Exporting CSV requires separate `bi:export` permission (split sensitive action!)
 */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const { searchParams } = new URL(req.url);
    const rawType = searchParams.get("workspaceType") || "venture";
    const workspaceType: WorkspaceType = (WORKSPACE_TYPES as readonly string[]).includes(rawType)
      ? (rawType as WorkspaceType)
      : "venture";
    const workspaceId = (searchParams.get("workspaceId") || "").trim();
    const format = (searchParams.get("format") || "json").toLowerCase();

    if (!workspaceId) {
      return NextResponse.json({ message: "workspaceId is required." }, { status: 400 });
    }

    const authz = await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: format === "csv" ? "bi:export" : "bi:read_metrics",
      auditAction: format === "csv" ? "growth:analytics:export_csv" : "growth:analytics:read",
    });

    await dbConnect();
    const [leads, followups, content, campaigns, auditEvents] = await Promise.all([
      GrowthLead.find({ workspaceType, workspaceId }).lean<Array<Record<string, unknown>>>(),
      GrowthFollowUp.find({ workspaceType, workspaceId }).lean<Array<Record<string, unknown>>>(),
      GrowthContentItem.find({ workspaceType, workspaceId }).lean<Array<Record<string, unknown>>>(),
      GrowthCampaign.find({ workspaceType, workspaceId }).lean<Array<Record<string, unknown>>>(),
      authz.effectivePermissions.includes("governance:read_audit")
        ? AuditEvent.find({ workspaceType, workspaceId })
            .sort({ createdAt: -1 })
            .limit(25)
            .lean<Array<Record<string, unknown>>>()
        : Promise.resolve([]),
    ]);

    if (format === "csv") {
      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        action: "growth:analytics:exported_csv",
        resourceType: "dashboard",
        resourceId: workspaceId,
        metadata: { rowCount: leads.length },
      });

      const header = "Name,Company,Role,Vertical,Source,Stage,Score,Grade,DealValueINR,Consent";
      const rows = leads.map((l) =>
        [
          l.fullName,
          l.company,
          l.roleTitle,
          l.vertical,
          l.source,
          l.stage,
          l.score,
          l.grade,
          l.dealValueInr ?? 0,
          l.consentStatus ?? "granted",
        ]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      );
      return new NextResponse([header, ...rows].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="sankalp-growth-leads-${workspaceId.slice(-6)}.csv"`,
        },
      });
    }

    const totalLeads = leads.length;
    const hotLeads = leads.filter((l) => l.grade === "hot").length;
    const avgScore = totalLeads
      ? Math.round(leads.reduce((acc, l) => acc + Number(l.score || 0), 0) / totalLeads)
      : 0;

    const pipelineValueInr = leads
      .filter((l) => l.stage !== "lost")
      .reduce((acc, l) => acc + Number(l.dealValueInr || 0), 0);
    const wonRevenueInr = leads
      .filter((l) => l.stage === "won")
      .reduce((acc, l) => acc + Number(l.dealValueInr || 0), 0);

    const slaEvaluations = leads.map((l) =>
      evaluateLeadSla({
        grade: String(l.grade || "nurture") as "hot" | "warm" | "nurture",
        createdAt: (l.createdAt as Date) || new Date(),
        firstResponseAt: (l.firstResponseAt as Date | null) ?? null,
      })
    );
    const slaCompliantCount = slaEvaluations.filter(
      (s) => s.status === "met" || s.status === "on_track"
    ).length;
    const slaCompliancePct = totalLeads
      ? Math.round((slaCompliantCount / totalLeads) * 100)
      : 100;

    // Funnel distribution
    const stageOrder = ["new", "enriched", "qualified", "sales_handoff", "proposal", "won"];
    const stageLabels: Record<string, string> = {
      new: "Ingested",
      enriched: "Enriched",
      qualified: "Qualified",
      sales_handoff: "Sales Handoff",
      proposal: "Proposal",
      won: "Won",
    };
    const funnel = stageOrder.map((st) => ({
      stage: stageLabels[st],
      count: leads.filter((l) => l.stage === st).length,
    }));

    // Source attribution
    const sourceCounts = new Map<string, { leads: number; hot: number }>();
    for (const l of leads) {
      const src = String(l.source || "web_form");
      const cur = sourceCounts.get(src) || { leads: 0, hot: 0 };
      cur.leads += 1;
      if (l.grade === "hot") cur.hot += 1;
      sourceCounts.set(src, cur);
    }
    const sourceAttribution = Array.from(sourceCounts.entries()).map(([source, val]) => ({
      source: source.replace("_", " ").toUpperCase(),
      leads: val.leads,
      hot: val.hot,
    }));

    // Campaign performance comparison
    const campaignPerformance = campaigns.map((c) => {
      const actuals = (c.actuals as Record<string, number>) || {};
      const kpis = (c.kpis as Record<string, number>) || {};
      return {
        name: String(c.name || "Campaign").slice(0, 22),
        budgetK: Math.round(Number(c.budgetInr || 0) / 1000),
        spendK: Math.round(Number(actuals.spendInr || 0) / 1000),
        revenueK: Math.round(Number(actuals.revenueAttributedInr || 0) / 1000),
        leads: Number(actuals.leadsGenerated || 0),
        targetLeads: Number(kpis.targetLeads || 0),
      };
    });

    const totalSpendInr = campaigns.reduce(
      (sum, c) => sum + Number((c.actuals as Record<string, number>)?.spendInr || 0),
      0
    );
    const totalAttributedRevInr =
      wonRevenueInr +
      campaigns.reduce(
        (sum, c) =>
          sum + Number((c.actuals as Record<string, number>)?.revenueAttributedInr || 0),
        0
      );

    return NextResponse.json({
      aiEngine: getAiEngineMeta(),
      canExport: authz.effectivePermissions.includes("bi:export"),
      canReadAudit: authz.effectivePermissions.includes("governance:read_audit"),
      kpis: {
        totalLeads,
        hotLeads,
        avgScore,
        slaCompliancePct,
        pipelineValueInr,
        wonRevenueInr,
        totalSpendInr,
        roas: totalSpendInr > 0 ? Number((totalAttributedRevInr / totalSpendInr).toFixed(1)) : 0,
        followupsApproved: followups.filter((f) => f.status === "approved" || f.status === "sent")
          .length,
        followupsPending: followups.filter((f) => f.status === "pending_approval").length,
        contentPublished: content.filter((c) => c.status === "published" || c.status === "scheduled")
          .length,
        activeCampaigns: campaigns.filter((c) => c.status === "active").length,
      },
      funnel,
      sourceAttribution,
      campaignPerformance,
      auditEvents: JSON.parse(JSON.stringify(auditEvents)),
    });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}
