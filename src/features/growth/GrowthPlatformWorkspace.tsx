"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  Calendar,
  Cpu,
  Database,
  FileText,
  Megaphone,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { WORKSPACE_ROLE_LABELS } from "@/lib/workspaceRbac";
import { LeadManagementTab } from "./LeadManagementTab";
import { ContentAndPlannerTab, FollowUpTab } from "./FollowUpAndContentTabs";
import { BusinessAnalyticsTab, CampaignGeneratorTab } from "./CampaignAndAnalyticsTabs";
import type {
  GrowthAnalyticsDto,
  GrowthCampaignDto,
  GrowthContentItemDto,
  GrowthFollowUpDto,
  GrowthLeadDto,
  GrowthWorkspaceOption,
} from "./types";

type GrowthTab = "leads" | "followups" | "studio" | "planner" | "campaigns" | "analytics";

export function GrowthPlatformWorkspace() {
  const [tab, setTab] = useState<GrowthTab>("leads");
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [workspaces, setWorkspaces] = useState<GrowthWorkspaceOption[]>([]);
  const [selectedWs, setSelectedWs] = useState<GrowthWorkspaceOption | null>(null);
  const [newVentureName, setNewVentureName] = useState("");
  const [creatingWs, setCreatingWs] = useState(false);

  const [aiEngine, setAiEngine] = useState<{
    configured: boolean;
    provider: string;
    model: string;
  }>({ configured: false, provider: "open-heuristic-fallback", model: "deterministic-growth-v1" });

  const [leads, setLeads] = useState<GrowthLeadDto[]>([]);
  const [followups, setFollowups] = useState<GrowthFollowUpDto[]>([]);
  const [contentItems, setContentItems] = useState<GrowthContentItemDto[]>([]);
  const [campaigns, setCampaigns] = useState<GrowthCampaignDto[]>([]);
  const [analytics, setAnalytics] = useState<GrowthAnalyticsDto | null>(null);
  const [analyticsDenied, setAnalyticsDenied] = useState<string | null>(null);
  const [preselectedLeadId, setPreselectedLeadId] = useState<string | undefined>(undefined);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3800);
  }, []);

  const loadWorkspaces = useCallback(async () => {
    const res = await fetch("/api/workspaces");
    if (!res.ok) return;
    const data = await res.json();
    const list = (data.workspaces || []) as GrowthWorkspaceOption[];
    setWorkspaces(list);
    setSelectedWs((prev) => {
      if (prev) {
        const match = list.find(
          (w) => w.workspaceId === prev.workspaceId && w.workspaceType === prev.workspaceType
        );
        if (match) return match;
      }
      return list[0] ?? null;
    });
  }, []);

  const loadWorkspaceData = useCallback(async (ws: GrowthWorkspaceOption) => {
    const qs = `workspaceType=${ws.workspaceType}&workspaceId=${ws.workspaceId}`;
    const [lRes, fRes, cRes, camRes, anRes] = await Promise.all([
      fetch(`/api/growth/leads?${qs}`),
      fetch(`/api/growth/followups?${qs}`),
      fetch(`/api/growth/content?${qs}`),
      fetch(`/api/growth/campaigns?${qs}`),
      fetch(`/api/growth/analytics?${qs}`),
    ]);

    if (lRes.ok) {
      const lj = await lRes.json();
      setLeads(lj.leads || []);
      if (lj.aiEngine) setAiEngine(lj.aiEngine);
    } else {
      setLeads([]);
    }
    if (fRes.ok) {
      const fj = await fRes.json();
      setFollowups(fj.followups || []);
    } else {
      setFollowups([]);
    }
    if (cRes.ok) {
      const cj = await cRes.json();
      setContentItems(cj.items || []);
    } else {
      setContentItems([]);
    }
    if (camRes.ok) {
      const camj = await camRes.json();
      setCampaigns(camj.campaigns || []);
    } else {
      setCampaigns([]);
    }
    if (anRes.ok) {
      const anj = await anRes.json();
      setAnalytics(anj);
      setAnalyticsDenied(null);
      if (anj.aiEngine) setAiEngine(anj.aiEngine);
    } else if (anRes.status === 403) {
      const err = await anRes.json().catch(() => ({ message: "Access denied" }));
      setAnalytics(null);
      setAnalyticsDenied(err.message || "Missing bi:read_metrics permission in this workspace.");
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadWorkspaces().finally(() => setLoading(false));
  }, [loadWorkspaces]);

  useEffect(() => {
    if (selectedWs) {
      loadWorkspaceData(selectedWs);
    }
  }, [selectedWs, loadWorkspaceData]);

  const handleCreateQuickVenture = async () => {
    if (!newVentureName.trim()) return;
    setCreatingWs(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newVentureName.trim(),
          primaryVertical: "AI & SaaS",
          stage: "Early Revenue",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not create venture");
      setNewVentureName("");
      notify(`Created "${json.venture.name}" workspace (Owner role assigned).`);
      await loadWorkspaces();
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Failed");
    } finally {
      setCreatingWs(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!selectedWs) return;
    setSeeding(true);
    try {
      const res = await fetch("/api/growth/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: selectedWs.workspaceType,
          workspaceId: selectedWs.workspaceId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Seed failed");
      notify(
        json.alreadySeeded
          ? "Workspace already has growth data."
          : "Loaded 7 multi-source leads, follow-up drafts, social calendar, and 2 active campaigns!"
      );
      await loadWorkspaceData(selectedWs);
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Seed failed");
    } finally {
      setSeeding(false);
    }
  };

  const pendingApprovals = followups.filter((f) => f.status === "pending_approval").length;

  const navTabs: Array<{
    id: GrowthTab;
    label: string;
    shortLabel: string;
    icon: typeof Users;
    badge?: number;
  }> = [
    { id: "leads", label: "Lead Inbox & Scoring", shortLabel: "Leads", icon: Users, badge: leads.length },
    { id: "followups", label: "Follow-up AI", shortLabel: "Follow-up", icon: Send, badge: pendingApprovals },
    { id: "studio", label: "Content Studio", shortLabel: "Content", icon: FileText },
    { id: "planner", label: "Social Planner", shortLabel: "Planner", icon: Calendar },
    { id: "campaigns", label: "Campaign AI", shortLabel: "Campaigns", icon: Megaphone },
    { id: "analytics", label: "Analytics & Audit", shortLabel: "Analytics", icon: BarChart3 },
  ];

  if (loading) {
    return (
      <div className="rounded-3xl border border-[#E9E3D8] bg-[#FAF8F3] p-12 text-center text-sm text-[#565C68]">
        Initializing AI Growth &amp; Marketing Automation Platform...
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] rounded-none border-0 bg-[#FAF8F3] pb-24 text-[#181A1F] sm:rounded-3xl sm:border sm:border-[#E9E3D8] sm:pb-6 sm:shadow-sm">
      {/* Executive Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E3D8] bg-white/95 px-4 py-4 sm:rounded-t-3xl sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-extrabold tracking-[0.07em] text-[#181A1F]">
              SANKALP
            </span>
            <span className="h-3.5 w-px bg-[#D9C7A7]" />
            <span className="font-serif text-sm italic text-[#565C68]">
              AI Growth &amp; Marketing Automation OS
            </span>
            <span
              title={
                aiEngine.configured
                  ? `Connected live to Groq (${aiEngine.model})`
                  : "Using open-source deterministic fallback. Add GROQ_API_KEY in Netlify env to enable live Llama 3.3 70B."
              }
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                aiEngine.configured
                  ? "bg-[#E3F4EC] text-[#157A52]"
                  : "bg-[#F4ECE0] text-[#7B5B27]"
              }`}
            >
              <Cpu className="h-3 w-3" />
              {aiEngine.configured ? "Groq Llama 3.3 70B Live" : "Llama 3.3 Ready (Fallback Active)"}
            </span>
          </div>

          {selectedWs && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#565C68]">
              <select
                value={`${selectedWs.workspaceType}:${selectedWs.workspaceId}`}
                onChange={(e) => {
                  const [wt, wid] = e.target.value.split(":");
                  const next = workspaces.find(
                    (w) => w.workspaceType === wt && w.workspaceId === wid
                  );
                  if (next) setSelectedWs(next);
                }}
                className="rounded-lg border border-[#D9C7A7] bg-[#FBF7EE] px-2.5 py-1 text-xs font-bold text-[#181A1F]"
              >
                {workspaces.map((ws) => (
                  <option
                    key={`${ws.workspaceType}:${ws.workspaceId}`}
                    value={`${ws.workspaceType}:${ws.workspaceId}`}
                  >
                    {ws.name} ({ws.workspaceType.toUpperCase()})
                  </option>
                ))}
              </select>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F1EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#3E4450]">
                <ShieldCheck className="h-3 w-3 text-[#8E6B32]" />
                {WORKSPACE_ROLE_LABELS[selectedWs.role]}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedWs && leads.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDemo}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#157A52] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#116342] disabled:opacity-60"
            >
              <Database className="h-3.5 w-3.5" />
              {seeding ? "Loading demo..." : "Load Demo Pipeline"}
            </button>
          )}
          <Link
            href="/identity"
            className="inline-flex items-center gap-1 rounded-full border border-[#D9C7A7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#7B5B27] hover:bg-[#FBF7EE]"
          >
            Workspace RBAC →
          </Link>
        </div>
      </header>

      {/* Interactive Figure 1 End-to-End Platform Architecture Strip */}
      {selectedWs && (
        <div className="border-b border-[#E9E3D8] bg-[#FBF7EE]/70 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden text-[11px] font-semibold">
            {[
              { id: "leads" as const, step: "1. Lead Ingestion & Scoring" },
              { id: "followups" as const, step: "2. Follow-up Automation" },
              { id: "studio" as const, step: "3. Content AI" },
              { id: "planner" as const, step: "4. Social Planner" },
              { id: "campaigns" as const, step: "5. Campaign AI" },
              { id: "analytics" as const, step: "6. Analytics Feedback" },
            ].map((node, idx, arr) => (
              <div key={node.id} className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTab(node.id)}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    tab === node.id
                      ? "bg-[#8E6B32] text-white"
                      : "bg-white text-[#565C68] ring-1 ring-[#E9E3D8] hover:text-[#181A1F]"
                  }`}
                >
                  {node.step}
                </button>
                {idx < arr.length - 1 && <span className="text-[#C7B38E]">→</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Desktop Tabs */}
      {selectedWs && (
        <nav className="hidden md:flex flex-wrap items-center gap-1.5 border-b border-[#E9E3D8] bg-white px-6 py-2.5">
          {navTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#F3ECE0] text-[#181A1F] ring-1 ring-[#D9C7A7]"
                    : "text-[#565C68] hover:bg-[#FAF8F3] hover:text-[#181A1F]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-[#8E6B32]" : "text-[#868C98]"}`} />
                {item.label}
                {item.badge ? (
                  <span className="rounded-full bg-[#8E6B32]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#7B5B27] tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      )}

      {/* Main Content */}
      <div className="p-4 sm:p-6">
        {toast && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-[#D9C7A7] bg-[#FBF7EE] px-4 py-2.5 text-xs font-semibold text-[#7B5B27] sm:text-sm">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {!selectedWs ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-[#E9E3D8] bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4ECE0] text-[#8E6B32]">
              <Building2 className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#181A1F]">
              Create Your First Growth Venture Workspace
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#565C68]">
              Leads, AI campaigns, social calendars, and revenue analytics are strictly isolated inside scoped Workspaces (Ventures or Organizations). Create a Venture below to launch all 7 AI modules.
            </p>
            <div className="mt-5 flex gap-2">
              <input
                value={newVentureName}
                onChange={(e) => setNewVentureName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCreateQuickVenture()}
                placeholder="Venture name (e.g. Syncro Labs)"
                className="flex-1 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                disabled={creatingWs || !newVentureName.trim()}
                onClick={handleCreateQuickVenture}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8E6B32] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> Create
              </button>
            </div>
          </div>
        ) : (
          <>
            {tab === "leads" && (
              <LeadManagementTab
                workspace={selectedWs}
                leads={leads}
                onRefresh={() => loadWorkspaceData(selectedWs)}
                onDraftFollowUpForLead={(lead) => {
                  setPreselectedLeadId(lead._id);
                  setTab("followups");
                }}
                onNotify={notify}
              />
            )}
            {tab === "followups" && (
              <FollowUpTab
                workspace={selectedWs}
                leads={leads}
                followups={followups}
                preselectedLeadId={preselectedLeadId}
                onRefresh={() => loadWorkspaceData(selectedWs)}
                onNotify={notify}
              />
            )}
            {tab === "studio" && (
              <ContentAndPlannerTab
                workspace={selectedWs}
                items={contentItems}
                mode="studio"
                onRefresh={() => loadWorkspaceData(selectedWs)}
                onNotify={notify}
              />
            )}
            {tab === "planner" && (
              <ContentAndPlannerTab
                workspace={selectedWs}
                items={contentItems}
                mode="planner"
                onRefresh={() => loadWorkspaceData(selectedWs)}
                onNotify={notify}
              />
            )}
            {tab === "campaigns" && (
              <CampaignGeneratorTab
                workspace={selectedWs}
                campaigns={campaigns}
                onRefresh={() => loadWorkspaceData(selectedWs)}
                onNotify={notify}
              />
            )}
            {tab === "analytics" && (
              <BusinessAnalyticsTab
                workspace={selectedWs}
                analytics={analytics}
                deniedMessage={analyticsDenied}
              />
            )}
          </>
        )}
      </div>

      {/* Mobile Sticky Bottom Navigation */}
      {selectedWs && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E9E3D8] bg-white/95 px-1.5 py-1.5 backdrop-blur-md md:hidden">
          <div className="mx-auto grid max-w-lg grid-cols-6 gap-0.5">
            {navTabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex flex-col items-center justify-center rounded-xl py-1.5 ${
                    active ? "bg-[#F3ECE0] text-[#181A1F]" : "text-[#565C68]"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[#8E6B32]" : "text-[#6B7280]"}`} />
                  <span className="mt-0.5 text-[9.5px] font-semibold">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
