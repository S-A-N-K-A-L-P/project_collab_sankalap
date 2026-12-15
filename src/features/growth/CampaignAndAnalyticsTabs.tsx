"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CheckCircle2,
  Download,
  History,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Rocket,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import type {
  GrowthAnalyticsDto,
  GrowthCampaignDto,
  GrowthWorkspaceOption,
} from "./types";

/* ── MODULE 6: AI MARKETING CAMPAIGN GENERATOR ────────────────────────────── */
export function CampaignGeneratorTab({
  workspace,
  campaigns,
  onRefresh,
  onNotify,
}: {
  workspace: GrowthWorkspaceOption;
  campaigns: GrowthCampaignDto[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [vertical, setVertical] = useState("AI & SaaS");
  const [icp, setIcp] = useState("Seed to Series-A Founders & Growth Heads");
  const [goal, setGoal] = useState("Qualified Enterprise Demos");
  const [budgetInr, setBudgetInr] = useState("100000");
  const [productSummary, setProductSummary] = useState(
    "One AI-assisted platform combining multi-source lead management, explainable lead scoring, human-approved follow-ups, and campaign analytics."
  );
  const [channels, setChannels] = useState<string[]>(["LinkedIn", "Email", "Google Ads"]);
  const [busy, setBusy] = useState(false);

  const toggleChannel = (ch: string) => {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]
    );
  };

  const generateCampaign = async () => {
    if (!name.trim()) {
      onNotify("Enter a campaign name.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/growth/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          name: name.trim(),
          vertical,
          icp,
          goal,
          budgetInr: Number(budgetInr) || 75000,
          productSummary,
          channels: channels.length ? channels : ["LinkedIn", "Email"],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not generate campaign");
      onNotify(`Generated "${json.campaign.name}" blueprint via ${json.campaign.aiProvider}.`);
      setName("");
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  };

  const setCampaignStatus = async (
    campaignId: string,
    status: "approved" | "active" | "paused" | "completed"
  ) => {
    setBusy(true);
    try {
      const res = await fetch("/api/growth/campaigns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          campaignId,
          status,
        }),
      });
      if (!res.ok) throw new Error("Status update failed");
      onNotify(`Campaign status updated to ${status}.`);
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#181A1F]">AI Marketing Campaign Generator</h2>
            <p className="text-xs text-[#565C68]">
              Generate positioning hooks, channel budget splits, A/B ad copy variants, email sequences, and target CPL/ROAS KPIs in one click.
            </p>
          </div>
          <Megaphone className="h-5 w-5 text-[#8E6B32]" />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Campaign Name * (e.g. Q1 FinTech Demo Push)"
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
          />
          <input
            value={vertical}
            onChange={(e) => setVertical(e.target.value)}
            placeholder="Vertical (FinTech, EdTech, AI & SaaS)"
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
          />
          <input
            value={budgetInr}
            onChange={(e) => setBudgetInr(e.target.value)}
            placeholder="Budget (INR)"
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
          />
          <input
            value={icp}
            onChange={(e) => setIcp(e.target.value)}
            placeholder="Ideal Customer Profile (ICP)"
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 sm:col-span-2"
          />
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Primary Goal"
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
          />
        </div>

        <textarea
          rows={2}
          value={productSummary}
          onChange={(e) => setProductSummary(e.target.value)}
          placeholder="Value proposition & product summary"
          className="mt-2.5 w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-xs"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {["LinkedIn", "Email", "Google Ads", "Instagram", "WhatsApp"].map((ch) => {
              const on = channels.includes(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleChannel(ch)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    on
                      ? "bg-[#8E6B32] text-white"
                      : "border border-[#E9E3D8] bg-[#FAF8F3] text-[#565C68]"
                  }`}
                >
                  {on ? "✓ " : "+ "}
                  {ch}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={busy || !name.trim()}
            onClick={generateCampaign}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-50"
          >
            <Wand2 className="h-3.5 w-3.5" />
            {busy ? "Architecting Campaign..." : "Generate Campaign Blueprint"}
          </button>
        </div>
      </section>

      {/* Campaign Blueprints */}
      <div className="space-y-4">
        {campaigns.map((c) => (
          <article key={c._id} className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#181A1F]">{c.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase ${
                      c.status === "active"
                        ? "bg-[#E3F4EC] text-[#157A52]"
                        : c.status === "paused"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-[#F4ECE0] text-[#7B5B27]"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#565C68]">
                  {c.vertical} · ICP: {c.icp} · Budget: ₹{c.budgetInr.toLocaleString("en-IN")}
                </p>
              </div>

              <div className="flex gap-2">
                {c.status === "draft" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setCampaignStatus(c._id, "active")}
                    className="inline-flex items-center gap-1 rounded-full bg-[#157A52] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#116342]"
                  >
                    <Rocket className="h-3.5 w-3.5" /> Approve &amp; Launch
                  </button>
                )}
                {c.status === "active" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setCampaignStatus(c._id, "paused")}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E9E3D8] px-3 py-1.5 text-xs font-semibold text-[#565C68]"
                  >
                    <PauseCircle className="h-3.5 w-3.5" /> Pause
                  </button>
                )}
                {c.status === "paused" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setCampaignStatus(c._id, "active")}
                    className="inline-flex items-center gap-1 rounded-full bg-[#8E6B32] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <PlayCircle className="h-3.5 w-3.5" /> Resume
                  </button>
                )}
              </div>
            </div>

            {c.positioningHook && (
              <div className="mt-3 rounded-xl border border-[#EAE4D9] bg-[#FAF8F3] px-3.5 py-2.5 text-xs font-medium text-[#181A1F]">
                <strong className="text-[#8E6B32]">Positioning Hook: </strong>
                {c.positioningHook}
              </div>
            )}

            {/* Target KPIs + Channel Budget Split */}
            <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3">
                <div className="text-[10.5px] font-semibold uppercase text-[#868C98]">Target Leads</div>
                <div className="mt-0.5 text-lg font-bold text-[#181A1F] tabular-nums">
                  {c.kpis?.targetLeads ?? 0}{" "}
                  <span className="text-xs font-normal text-[#565C68]">
                    ({c.actuals?.leadsGenerated ?? 0} actual)
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3">
                <div className="text-[10.5px] font-semibold uppercase text-[#868C98]">Target CPL</div>
                <div className="mt-0.5 text-lg font-bold text-[#8E6B32] tabular-nums">
                  ₹{c.kpis?.targetCplInr ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3">
                <div className="text-[10.5px] font-semibold uppercase text-[#868C98]">Projected ROAS</div>
                <div className="mt-0.5 text-lg font-bold text-[#157A52] tabular-nums">
                  {c.kpis?.projectedRoas ?? 0}x
                </div>
              </div>
            </div>

            {/* A/B Ad Variants */}
            {(c.adVariants || []).length > 0 && (
              <div className="mt-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#565C68]">
                  A/B Ad Variants
                </div>
                <div className="mt-2 grid gap-2.5 md:grid-cols-3">
                  {c.adVariants.map((ad, idx) => (
                    <div
                      key={`${c._id}-ad-${idx}`}
                      className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3 text-xs"
                    >
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#7B5B27] ring-1 ring-[#E9E3D8]">
                        {ad.channel}
                      </span>
                      <div className="mt-1.5 font-bold text-[#181A1F]">{ad.headline}</div>
                      <p className="mt-1 text-[11.5px] text-[#565C68]">{ad.primaryText}</p>
                      <div className="mt-2 text-[11px] font-semibold text-[#8E6B32]">
                        CTA: {ad.cta}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Drip Sequence */}
            {(c.emailSequence || []).length > 0 && (
              <div className="mt-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#565C68]">
                  Automated Nurture Sequence
                </div>
                <div className="mt-2 space-y-1.5">
                  {c.emailSequence.map((step, i) => (
                    <div
                      key={`${c._id}-seq-${i}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0EBE1] bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="mr-2 rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[10px] font-bold text-[#7B5B27]">
                          Day {step.day}
                        </span>
                        <strong className="text-[#181A1F]">{step.subject}</strong>
                        <span className="ml-2 text-[#565C68]">— {step.outline}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

/* ── MODULE 7: BUSINESS ANALYTICS DASHBOARD (RBAC-GATED BI) ───────────────── */
export function BusinessAnalyticsTab({
  workspace,
  analytics,
  deniedMessage,
}: {
  workspace: GrowthWorkspaceOption;
  analytics: GrowthAnalyticsDto | null;
  deniedMessage: string | null;
}) {
  if (deniedMessage) {
    return (
      <div className="rounded-2xl border border-[#D9C7A7] bg-[#FBF7EE] p-8 text-center">
        <ShieldCheck className="mx-auto h-9 w-9 text-[#8E6B32]" />
        <h3 className="mt-3 text-base font-bold text-[#181A1F]">
          Workspace BI Permission Required
        </h3>
        <p className="mt-1 text-xs text-[#565C68]">{deniedMessage}</p>
        <p className="mt-2 text-[11px] text-[#7B5B27]">
          Enforced server-side via Workspace RBAC (`bi:read_metrics` is separated from Hiring, Guest, and Member roles).
        </p>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="rounded-2xl border border-[#E9E3D8] bg-white p-8 text-center text-xs text-[#565C68]">
        Loading live revenue &amp; marketing analytics...
      </div>
    );
  }

  const exportUrl = `/api/growth/analytics?workspaceType=${workspace.workspaceType}&workspaceId=${workspace.workspaceId}&format=csv`;

  return (
    <div className="space-y-5">
      {/* Header + RBAC-split Export Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#181A1F]">
            Business Growth &amp; Attribution Dashboard
          </h2>
          <p className="text-xs text-[#565C68]">
            End-to-end telemetry from Lead Ingestion → AI Scoring → Human-Approved Outreach → Attributed Revenue.
          </p>
        </div>

        {analytics.canExport ? (
          <a
            href={exportUrl}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
          >
            <Download className="h-3.5 w-3.5" /> Export Leads CSV (`bi:export`)
          </a>
        ) : (
          <span className="rounded-full border border-[#E9E3D8] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#868C98]">
            CSV export requires separate `bi:export` grant
          </span>
        )}
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Active Pipeline", value: `₹${(analytics.kpis.pipelineValueInr / 100000).toFixed(1)}L` },
          { label: "Won Revenue", value: `₹${(analytics.kpis.wonRevenueInr / 100000).toFixed(1)}L` },
          { label: "Blended ROAS", value: `${analytics.kpis.roas}x` },
          { label: "Avg AI Score", value: `${analytics.kpis.avgScore}/100` },
          { label: "SLA Compliance", value: `${analytics.kpis.slaCompliancePct}%` },
          { label: "Human Approvals", value: String(analytics.kpis.followupsApproved) },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#E9E3D8] bg-white p-3.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#868C98]">
              {k.label}
            </div>
            <div className="mt-1 text-xl font-bold text-[#181A1F] tabular-nums">{k.value}</div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#181A1F]">
            <BarChart3 className="h-4 w-4 text-[#8E6B32]" />
            Lead-to-Revenue Funnel
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.funnel}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: "#565C68" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#565C68" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#8E6B32" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#181A1F]">
            <CheckCircle2 className="h-4 w-4 text-[#157A52]" />
            Lead Source Attribution (Total vs. Hot)
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.sourceAttribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                <XAxis dataKey="source" tick={{ fontSize: 10, fill: "#565C68" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#565C68" }} />
                <Tooltip />
                <Bar dataKey="leads" name="Total Leads" fill="#D9C7A7" radius={[6, 6, 0, 0]} />
                <Bar dataKey="hot" name="Hot Leads (≥75)" fill="#157A52" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Campaign ROI Chart */}
      {analytics.campaignPerformance.length > 0 && (
        <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
          <div className="mb-3 text-sm font-bold text-[#181A1F]">
            Campaign Spend vs. Attributed Revenue (₹ Thousands)
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.campaignPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#565C68" }} />
                <YAxis tick={{ fontSize: 11, fill: "#565C68" }} />
                <Tooltip />
                <Bar dataKey="spendK" name="Spend (₹k)" fill="#C29B51" radius={[6, 6, 0, 0]} />
                <Bar dataKey="revenueK" name="Attributed Revenue (₹k)" fill="#157A52" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Governance & DPDP Audit Trail */}
      {analytics.canReadAudit && (
        <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#181A1F]">
            <History className="h-4 w-4 text-[#8E6B32]" />
            Live Compliance &amp; AI Action Audit Trail ({analytics.auditEvents.length})
          </div>
          <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto">
            {analytics.auditEvents.map((ev) => (
              <div
                key={ev._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F0EBE1] bg-[#FAF8F3] px-3 py-2 text-[11.5px]"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      ev.outcome === "allowed"
                        ? "bg-[#E3F4EC] text-[#157A52]"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {ev.outcome}
                  </span>
                  <span className="font-mono font-semibold text-[#7B5B27]">{ev.action}</span>
                  <span className="text-[#565C68]">({ev.resourceType})</span>
                </div>
                <span className="text-[10.5px] text-[#868C98] tabular-nums">
                  {new Date(ev.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
