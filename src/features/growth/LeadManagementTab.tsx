"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Flame,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { LEAD_SOURCES, LEAD_STAGES } from "@/lib/growthScoring";
import type { GrowthLeadDto, GrowthWorkspaceOption } from "./types";

interface LeadManagementTabProps {
  workspace: GrowthWorkspaceOption;
  leads: GrowthLeadDto[];
  onRefresh: () => Promise<void>;
  onDraftFollowUpForLead: (lead: GrowthLeadDto) => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_CSV = `name,email,company,role,source,tags,notes
Vikram Joshi,vikram@paycraft.in,PayCraft,Co-Founder & CTO,linkedin,FinTech;UPI,Looking for AI lead scoring demo
Priya Nair,priya@learnspark.co,LearnSpark,Head of Marketing,web_form,EdTech;B2B,Need automated social planner & followups`;

export function LeadManagementTab({
  workspace,
  leads,
  onRefresh,
  onDraftFollowUpForLead,
  onNotify,
}: LeadManagementTabProps) {
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState<"all" | "hot" | "warm" | "nurture" | "handoff">("all");
  const [activeLead, setActiveLead] = useState<GrowthLeadDto | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [intakeMode, setIntakeMode] = useState<"single" | "csv">("single");
  const [busy, setBusy] = useState(false);

  // Single lead intake fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [source, setSource] = useState<string>("web_form");
  const [vertical, setVertical] = useState("AI & SaaS");
  const [dealValue, setDealValue] = useState("150000");
  const [notes, setNotes] = useState("");

  // CSV bulk text
  const [csvText, setCsvText] = useState("");

  const filtered = leads.filter((l) => {
    if (gradeFilter === "handoff" && l.stage !== "sales_handoff") return false;
    if (["hot", "warm", "nurture"].includes(gradeFilter) && l.grade !== gradeFilter) return false;
    if (!search.trim()) return true;
    const hay = `${l.fullName} ${l.email} ${l.company} ${l.roleTitle} ${l.vertical} ${(l.tags || []).join(" ")} ${(l.techStack || []).join(" ")}`.toLowerCase();
    return hay.includes(search.trim().toLowerCase());
  });

  const hotCount = leads.filter((l) => l.grade === "hot").length;
  const handoffCount = leads.filter((l) => l.stage === "sales_handoff").length;
  const atRiskSlaCount = leads.filter(
    (l) => l.sla?.status === "breached" || l.sla?.status === "at_risk"
  ).length;

  const handleIngestSingle = async () => {
    if (!fullName.trim() || !email.trim()) {
      onNotify("Full name and valid email are required.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/growth/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          fullName: fullName.trim(),
          email: email.trim(),
          company: company.trim(),
          roleTitle: roleTitle.trim(),
          source,
          vertical,
          dealValueInr: Number(dealValue) || 0,
          notes: notes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Ingestion failed");
      onNotify(
        json.deduplicated
          ? "Duplicate email detected — merged & refreshed existing lead timeline."
          : `Ingested, enriched & scored ${json.lead.fullName} (${json.lead.score}/100).`
      );
      setFullName("");
      setEmail("");
      setCompany("");
      setRoleTitle("");
      setNotes("");
      setShowAddModal(false);
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Failed to add lead");
    } finally {
      setBusy(false);
    }
  };

  const handleIngestCsv = async () => {
    if (!csvText.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/growth/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          csvText,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "CSV import failed");
      onNotify(
        `CSV imported: ${json.summary.createdCount} new, ${json.summary.mergedDuplicates} deduplicated, ${json.summary.autoHandedOff} auto-handed to Sales.`
      );
      setCsvText("");
      setShowAddModal(false);
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "CSV import error");
    } finally {
      setBusy(false);
    }
  };

  const patchLead = async (
    leadId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/growth/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          ...payload,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Update failed");
      onNotify(successMsg);
      await onRefresh();
      if (json.lead && activeLead?._id === leadId) {
        setActiveLead({ ...activeLead, ...json.lead });
      }
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const slaBadge = (lead: GrowthLeadDto) => {
    const st = lead.sla?.status;
    if (st === "met") {
      return (
        <span className="rounded-full bg-[#E3F4EC] px-2 py-0.5 text-[10px] font-bold text-[#157A52]">
          SLA Met
        </span>
      );
    }
    if (st === "breached") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
          <AlertTriangle className="h-2.5 w-2.5" /> SLA Breached
        </span>
      );
    }
    if (st === "at_risk") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
          <Clock className="h-2.5 w-2.5" /> {Math.max(1, lead.sla?.remainingMinutes ?? 0)}m left
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F1EB] px-2 py-0.5 text-[10px] font-semibold text-[#565C68]">
        <Clock className="h-2.5 w-2.5" /> {lead.sla?.slaHours ?? 24}h SLA
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Centralized Leads", value: leads.length, accent: "text-[#181A1F]" },
          { label: "Hot Priority (≥75)", value: hotCount, accent: "text-[#157A52]" },
          { label: "Sales Handoffs", value: handoffCount, accent: "text-[#8E6B32]" },
          { label: "SLA Alerts", value: atRiskSlaCount, accent: atRiskSlaCount > 0 ? "text-red-600" : "text-[#157A52]" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#E9E3D8] bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#868C98]">
              {k.label}
            </div>
            <div className={`mt-1 text-2xl font-bold tabular-nums ${k.accent}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#868C98]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search leads by name, company, tech stack, vertical, or tag..."
            className="w-full rounded-xl border border-[#E9E3D8] bg-white py-2.5 pl-10 pr-4 text-sm text-[#181A1F] placeholder-[#868C98] focus:border-[#8E6B32] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
        >
          <Plus className="h-4 w-4" /> Ingest Lead / CSV
        </button>
      </div>

      {/* Priority Chips */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: "all" as const, label: `All (${leads.length})` },
          { id: "hot" as const, label: `Hot ≥75 (${hotCount})` },
          { id: "handoff" as const, label: `Sales Handoff (${handoffCount})` },
          { id: "warm" as const, label: "Warm (50–74)" },
          { id: "nurture" as const, label: "Nurture (<50)" },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setGradeFilter(chip.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              gradeFilter === chip.id
                ? "bg-[#8E6B32] text-white"
                : "border border-[#E9E3D8] bg-white text-[#565C68] hover:border-[#D9C7A7]"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Ranked Lead Inbox */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E9E3D8] bg-white p-10 text-center">
          <UserPlus className="mx-auto h-9 w-9 text-[#8E6B32]" />
          <p className="mt-2.5 text-base font-bold text-[#181A1F]">No leads in this view yet</p>
          <p className="mt-1 text-xs text-[#565C68]">
            Ingest a lead from Web Form, LinkedIn, Ads, or CSV — or click &quot;Load Demo Data&quot; in the header to populate sample leads &amp; campaigns.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((lead) => {
            const scoreStyle =
              lead.grade === "hot"
                ? "bg-[#E3F4EC] text-[#157A52] ring-[#C2E7D5]"
                : lead.grade === "warm"
                  ? "bg-[#F4ECE0] text-[#7B5B27] ring-[#D9C7A7]"
                  : "bg-[#F4F1EB] text-[#565C68] ring-[#E9E3D8]";
            return (
              <div
                key={lead._id}
                onClick={() => setActiveLead(lead)}
                className="group cursor-pointer rounded-2xl border border-[#E9E3D8] bg-white p-4 transition-all hover:border-[#D9C7A7] hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {/* Score Dial */}
                    <div
                      className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl ring-1 tabular-nums ${scoreStyle}`}
                    >
                      <span className="text-base font-extrabold leading-none">{lead.score}</span>
                      <span className="mt-0.5 text-[9px] font-bold uppercase">{lead.grade}</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[15px] font-bold text-[#181A1F] group-hover:text-[#7B5B27]">
                          {lead.fullName}
                        </h3>
                        <span className="rounded-full border border-[#E9E3D8] bg-[#FAF8F3] px-2 py-0.5 text-[10.5px] font-semibold uppercase text-[#565C68]">
                          {lead.stage.replace("_", " ")}
                        </span>
                        {slaBadge(lead)}
                        {lead.doNotContact && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            <Lock className="h-2.5 w-2.5" /> DNC / Opt-out
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#565C68]">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#181A1F]">
                          <Building2 className="h-3.5 w-3.5 text-[#8E6B32]" />
                          {lead.company}
                        </span>
                        {lead.roleTitle && (
                          <>
                            <span className="text-[#D4CEC3]">·</span>
                            <span>{lead.roleTitle}</span>
                          </>
                        )}
                        <span className="text-[#D4CEC3]">·</span>
                        <span>{lead.vertical}</span>
                        <span className="text-[#D4CEC3]">·</span>
                        <span className="uppercase text-[11px] font-medium text-[#868C98]">
                          {lead.source.replace("_", " ")}
                        </span>
                      </div>

                      {lead.aiRationale && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#4B525E]">
                          <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[#8E6B32]" />
                          {lead.aiRationale}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {(lead.techStack || []).slice(0, 4).map((t) => (
                          <span
                            key={t}
                            className="rounded-md bg-[#F4F1EB] px-2 py-0.5 text-[10.5px] font-medium text-[#3E4450]"
                          >
                            {t}
                          </span>
                        ))}
                        {(lead.dealValueInr ?? 0) > 0 && (
                          <span className="rounded-md bg-[#E3F4EC] px-2 py-0.5 text-[10.5px] font-bold text-[#157A52] tabular-nums">
                            ₹{(lead.dealValueInr / 1000).toFixed(0)}k est.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div
                    className="flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!lead.doNotContact && (
                      <button
                        type="button"
                        onClick={() => onDraftFollowUpForLead(lead)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D9C7A7] bg-[#FBF7EE] px-3 py-1.5 text-xs font-semibold text-[#7B5B27] hover:bg-[#F4ECE0]"
                      >
                        <Send className="h-3 w-3" /> Follow-up AI
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveLead(lead)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#8E6B32] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                    >
                      Inspect <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Multi-Source & CSV Ingestion Modal */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl border border-[#E9E3D8] bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#181A1F]">Ingest Leads (Auto-Dedupe &amp; Score)</h2>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="h-5 w-5 text-[#565C68]" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setIntakeMode("single")}
                className={`rounded-lg py-1.5 ${intakeMode === "single" ? "bg-white text-[#8E6B32] shadow-xs" : "text-[#565C68]"}`}
              >
                Single Lead (Web / LinkedIn / Ads)
              </button>
              <button
                type="button"
                onClick={() => setIntakeMode("csv")}
                className={`rounded-lg py-1.5 ${intakeMode === "csv" ? "bg-white text-[#8E6B32] shadow-xs" : "text-[#565C68]"}`}
              >
                Bulk CSV Import
              </button>
            </div>

            {intakeMode === "single" ? (
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name *"
                    className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                  />
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Work email *"
                    className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                  />
                  <input
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company (auto-inferred if blank)"
                    className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                  />
                  <input
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Role / Title (e.g. CTO, VP Growth)"
                    className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                  />
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s} value={s}>
                        Source: {s.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                  <input
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                    placeholder="Est. Deal Value (INR)"
                    className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                  />
                </div>
                <input
                  value={vertical}
                  onChange={(e) => setVertical(e.target.value)}
                  placeholder="Vertical (FinTech, EdTech, AI & SaaS...)"
                  className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                />
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Inbound inquiry / context notes (buying signals boost AI score)"
                  className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleIngestSingle}
                  className="w-full rounded-full bg-[#8E6B32] py-2.5 text-xs font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-50"
                >
                  {busy ? "Enriching & Scoring with AI..." : "Ingest, Enrich & AI Score"}
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#565C68]">
                    Paste CSV rows (deduplicated automatically by email):
                  </span>
                  <button
                    type="button"
                    onClick={() => setCsvText(SAMPLE_CSV)}
                    className="inline-flex items-center gap-1 font-semibold text-[#8E6B32] hover:underline"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Fill sample CSV
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="name,email,company,role,source,tags,notes"
                  className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3 font-mono text-[11px]"
                />
                <button
                  type="button"
                  disabled={busy || !csvText.trim()}
                  onClick={handleIngestCsv}
                  className="w-full rounded-full bg-[#8E6B32] py-2.5 text-xs font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-50"
                >
                  {busy ? "Importing & Deduplicating..." : "Run Bulk CSV Import"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lead Dossier Drawer (AI Score Breakdown, Unified Timeline & DPDP/GDPR Privacy) */}
      {activeLead && (
        <div
          onClick={() => setActiveLead(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#E9E3D8] bg-[#FAF8F3] p-5 shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-[#181A1F]">{activeLead.fullName}</h2>
                  <span className="rounded-full bg-[#E3F4EC] px-2.5 py-0.5 text-xs font-bold text-[#157A52] tabular-nums">
                    Score: {activeLead.score}/100 ({activeLead.grade.toUpperCase()})
                  </span>
                  {slaBadge(activeLead)}
                </div>
                <p className="mt-0.5 text-xs text-[#565C68]">
                  {activeLead.roleTitle || "Lead"} @ {activeLead.company} · {activeLead.email} · {activeLead.vertical}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveLead(null)}
                className="rounded-full p-1 text-[#565C68] hover:bg-[#EFEAE0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Explainable AI Score Breakdown */}
            <div className="mt-4 rounded-2xl border border-[#E9E3D8] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8E6B32]">
                  <Flame className="h-3.5 w-3.5" /> Explainable AI Score
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      patchLead(activeLead._id, { action: "rescore" }, "Re-scored lead with AI Core.")
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[#D9C7A7] bg-[#FBF7EE] px-3 py-1 text-[11px] font-semibold text-[#7B5B27] hover:bg-[#F4ECE0]"
                  >
                    <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} /> Re-score AI
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      patchLead(
                        activeLead._id,
                        { action: "log_engagement", summary: "Opened proposal deck & viewed pricing" },
                        "Logged content engagement & recalculated intent score."
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[#E9E3D8] bg-white px-3 py-1 text-[11px] font-semibold text-[#181A1F] hover:bg-[#FAF8F3]"
                  >
                    <Activity className="h-3 w-3 text-[#157A52]" /> + Log Engagement
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#3E4450]">{activeLead.aiRationale}</p>
              {activeLead.recommendedAction && (
                <div className="mt-2 rounded-xl bg-[#FBF7EE] px-3 py-2 text-xs font-medium text-[#7B5B27]">
                  <strong>Recommended next step:</strong> {activeLead.recommendedAction}
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2.5 text-[11px] sm:grid-cols-4">
                {[
                  { label: "ICP Fit", val: activeLead.scoreBreakdown?.fit ?? 0, max: 35 },
                  { label: "Intent", val: activeLead.scoreBreakdown?.intent ?? 0, max: 35 },
                  { label: "Velocity", val: activeLead.scoreBreakdown?.velocity ?? 0, max: 15 },
                  { label: "Completeness", val: activeLead.scoreBreakdown?.completeness ?? 0, max: 15 },
                ].map((b) => (
                  <div key={b.label} className="rounded-xl border border-[#F0EBE1] bg-[#FAF8F3] p-2.5">
                    <div className="flex justify-between text-[#565C68]">
                      <span>{b.label}</span>
                      <strong className="text-[#181A1F] tabular-nums">
                        {b.val}/{b.max}
                      </strong>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E9E3D8]">
                      <div
                        className="h-full rounded-full bg-[#8E6B32]"
                        style={{ width: `${Math.min(100, (b.val / b.max) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Stage & Sales Handoff Controls */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E9E3D8] bg-white p-4">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-[#181A1F]">Pipeline Stage:</span>
                <select
                  value={activeLead.stage}
                  disabled={busy}
                  onChange={(e) =>
                    patchLead(
                      activeLead._id,
                      { stage: e.target.value },
                      `Moved ${activeLead.fullName} to ${e.target.value.replace("_", " ")}.`
                    )
                  }
                  className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-2.5 py-1 font-semibold text-[#181A1F]"
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
              {!activeLead.doNotContact && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeLead;
                    setActiveLead(null);
                    onDraftFollowUpForLead(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                >
                  <Send className="h-3.5 w-3.5" /> Draft AI Follow-up
                </button>
              )}
            </div>

            {/* Unified Interaction Timeline */}
            <div className="mt-3.5 rounded-2xl border border-[#E9E3D8] bg-white p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#8E6B32]">
                Unified Interaction Timeline ({activeLead.timeline?.length ?? 0})
              </div>
              <div className="mt-2.5 max-h-48 space-y-2 overflow-y-auto">
                {(activeLead.timeline || []).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#F0EBE1] bg-[#FAF8F3] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#181A1F]">{ev.summary}</span>
                      <div className="text-[10.5px] text-[#868C98]">
                        {ev.actorName} · {ev.type.replace("_", " ")}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10.5px] text-[#868C98] tabular-nums">
                      {new Date(ev.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* DPDP / GDPR Privacy & Erasure Controls */}
            <div className="mt-3.5 rounded-2xl border border-[#E9E3D8] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#181A1F]">
                  <ShieldAlert className="h-4 w-4 text-[#8E6B32]" />
                  DPDP / GDPR Consent &amp; Data Privacy
                </div>
                <span className="rounded-full bg-[#F4F1EB] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#3E4450]">
                  Consent: {activeLead.consentStatus}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    patchLead(
                      activeLead._id,
                      {
                        action: "privacy_update",
                        doNotContact: !activeLead.doNotContact,
                        consentStatus: !activeLead.doNotContact ? "revoked" : "granted",
                      },
                      activeLead.doNotContact
                        ? "Restored outreach consent."
                        : "Enabled Do-Not-Contact & revoked consent (logged to Audit)."
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[#D9C7A7] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#7B5B27]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {activeLead.doNotContact ? "Restore Consent" : "Toggle Do-Not-Contact"}
                </button>

                {!activeLead.erasedAt && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Execute DPDP/GDPR Right-to-Erasure? This anonymizes personal email/name permanently while preserving aggregate funnel analytics."
                        )
                      ) {
                        patchLead(
                          activeLead._id,
                          { action: "dpdp_erase" },
                          "DPDP/GDPR erasure completed & recorded in Audit Log."
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Execute DPDP Erasure
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
