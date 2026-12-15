"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Circle,
  Code2,
  Compass,
  Crown,
  ExternalLink,
  Eye,
  Handshake,
  Info,
  Layers,
  LayoutGrid,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  PlusCircle,
  Search,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type { FounderCapabilities } from "@/lib/founderRbac";
import { FounderCard } from "./FounderCard";
import { FounderPhotoUploader } from "./FounderPhotoUploader";
import { FounderSwipeDeck } from "./FounderSwipeDeck";
import { FounderTrustConsole } from "./FounderTrustConsole";
import { resolveFounderPhotos } from "./founderMedia";
import type {
  FounderMessageDto,
  FounderPitchDto,
  FounderProfileDto,
  TractionCardDto,
} from "./types";

const VERTICALS = [
  "All",
  "AI & SaaS",
  "FinTech",
  "EdTech",
  "Climate & EV",
  "HealthTech",
  "AgriTech",
  "Logistics",
  "Consumer & D2C",
];

const ARCHETYPES = [
  "Technical / CTO",
  "Product & Design",
  "GTM / Sales / Growth",
  "Domain / Ops / Finance",
  "Solo Founder",
];

const STAGES = [
  "Exploring Ideas",
  "Validating Problem",
  "MVP Built",
  "Early Revenue",
  "Seed Backed",
];

const COMMITMENTS = [
  "Full-time Now",
  "Transitioning (30–90d)",
  "Nights & Weekends",
];

type TabId = "discover" | "dossier" | "pitches" | "vault" | "governance";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function FounderNetworkWorkspace() {
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab") as TabId | null;

  const [tab, setTab] = useState<TabId>("discover");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [me, setMe] = useState<FounderProfileDto | null>(null);
  const [email, setEmail] = useState("");
  const [profileStrength, setProfileStrength] = useState(0);
  const [capabilities, setCapabilities] = useState<FounderCapabilities | null>(null);

  // Discover state
  const [vertical, setVertical] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [founders, setFounders] = useState<FounderProfileDto[]>([]);
  const [sampleFounders, setSampleFounders] = useState<FounderProfileDto[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(true);
  const [discoverView, setDiscoverView] = useState<"swipe" | "grid">("swipe");
  const [showSampleInfo, setShowSampleInfo] = useState(false);

  // Pitches & Chat state
  const [pitchSection, setPitchSection] = useState<"pitches" | "chats" | "sprints">("pitches");
  const [incoming, setIncoming] = useState<FounderPitchDto[]>([]);
  const [sent, setSent] = useState<FounderPitchDto[]>([]);
  const [matches, setMatches] = useState<FounderPitchDto[]>([]);
  const [activeChatPartner, setActiveChatPartner] = useState<FounderProfileDto | null>(null);
  const [chatMessages, setChatMessages] = useState<FounderMessageDto[]>([]);
  const [chatInput, setChatInput] = useState("");

  // Modals & Editors
  const [inspectFounder, setInspectFounder] = useState<FounderProfileDto | null>(null);
  const [pitchTarget, setPitchTarget] = useState<FounderProfileDto | null>(null);
  const [pitchWhy, setPitchWhy] = useState("");
  const [pitchBring, setPitchBring] = useState("");
  const [pitchAgenda, setPitchAgenda] = useState("");

  const [editingDossier, setEditingDossier] = useState(false);
  const [addingProof, setAddingProof] = useState(false);
  const [proofTitle, setProofTitle] = useState("");
  const [proofMetric, setProofMetric] = useState("");
  const [proofDesc, setProofDesc] = useState("");

  // Vault stealth domain input
  const [domainInput, setDomainInput] = useState("");

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  const fetchMe = useCallback(async () => {
    const res = await fetch("/api/founders/me");
    if (!res.ok) return;
    const data = await res.json();
    setMe(data.profile);
    setEmail(data.email || "");
    setProfileStrength(data.profileStrength ?? 0);
    setCapabilities(data.capabilities ?? null);
    if (requestedTab === "governance" && data.capabilities?.hasTrustConsole) {
      setTab("governance");
    } else if (
      requestedTab &&
      ["discover", "dossier", "pitches", "vault"].includes(requestedTab)
    ) {
      setTab(requestedTab);
    }
  }, [requestedTab]);

  const fetchDiscover = useCallback(async () => {
    setDiscoverLoading(true);
    try {
      const params = new URLSearchParams();
      if (vertical && vertical !== "All") params.set("vertical", vertical);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (roleFilter) params.set("role", roleFilter);
      if (stageFilter) params.set("stage", stageFilter);
      const res = await fetch(`/api/founders/discover?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setFounders(data.founders ?? []);
      setSampleFounders(data.sampleFounders ?? []);
      const created = data.syncSummary?.createdCount ?? 0;
      const repaired = data.syncSummary?.repairedCount ?? 0;
      if (created > 0 || repaired > 0) {
        notify(
          `Synced S.A.N.K.A.L.P. directory (${created} new dossiers, ${repaired} repaired).`
        );
      }
    } finally {
      setDiscoverLoading(false);
    }
  }, [vertical, searchQuery, roleFilter, stageFilter, notify]);

  const fetchPitches = useCallback(async () => {
    const res = await fetch("/api/founders/pitches");
    if (!res.ok) return;
    const data = await res.json();
    setIncoming(data.incoming ?? []);
    setSent(data.sent ?? []);
    setMatches(data.matches ?? []);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchMe(), fetchPitches()]).finally(() => setLoading(false));
  }, [fetchMe, fetchPitches]);

  useEffect(() => {
    fetchDiscover();
  }, [fetchDiscover]);

  const saveProfilePatch = async (patch: Partial<FounderProfileDto>, message: string) => {
    const res = await fetch("/api/founders/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.message || "Could not update dossier");
      return false;
    }
    setMe(json.profile);
    setProfileStrength(json.profileStrength ?? profileStrength);
    notify(message);
    fetchDiscover();
    return true;
  };

  const handleImportSankalp = async () => {
    if (!me) return;
    const res = await fetch("/api/founders/import-sankalp");
    if (!res.ok) {
      notify("Unable to import S.A.N.K.A.L.P. projects right now.");
      return;
    }
    const { cards } = (await res.json()) as { cards: TractionCardDto[] };
    const existingIds = new Set((me.tractionCards || []).map((c) => c.id));
    const additions = (cards || []).filter((c) => !existingIds.has(c.id));
    if (additions.length === 0) {
      notify("No new S.A.N.K.A.L.P. / GitHub records found to attach.");
      return;
    }
    await saveProfilePatch(
      { tractionCards: [...additions, ...(me.tractionCards || [])] },
      `Attached ${additions.length} verified S.A.N.K.A.L.P. proof block(s).`
    );
  };

  const handleSendPitch = async () => {
    if (!pitchTarget || !pitchWhy.trim() || !pitchBring.trim()) {
      notify("Complete both why your thesis aligns and what you bring.");
      return;
    }
    const res = await fetch("/api/founders/pitches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toUserId: pitchTarget.userId,
        vertical: pitchTarget.primaryVertical,
        whyAlign: pitchWhy.trim(),
        whatIBring: pitchBring.trim(),
        agenda: pitchAgenda.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.message || "Could not send pitch");
      return;
    }
    setPitchTarget(null);
    setPitchWhy("");
    setPitchBring("");
    setPitchAgenda("");
    notify(`Focused pitch sent to ${pitchTarget.fullName}.`);
    await Promise.all([fetchPitches(), fetchDiscover()]);
  };

  const handlePitchAction = async (pitchId: string, action: "accept" | "decline" | "withdraw") => {
    const res = await fetch("/api/founders/pitches", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pitchId, action }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.message || "Failed to update pitch");
      return;
    }
    notify(
      action === "accept"
        ? "Match confirmed — direct founder chat unlocked!"
        : action === "decline"
          ? "Pitch passed."
          : "Pitch withdrawn."
    );
    await Promise.all([fetchPitches(), fetchDiscover()]);
    if (action === "accept") setPitchSection("chats");
  };

  const openChat = async (partner: FounderProfileDto) => {
    setActiveChatPartner(partner);
    const res = await fetch(`/api/founders/messages?with=${encodeURIComponent(partner.userId)}`);
    if (res.ok) {
      const data = await res.json();
      setChatMessages(data.messages ?? []);
    }
  };

  const sendChatMessage = async () => {
    if (!activeChatPartner || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput("");
    const res = await fetch("/api/founders/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toUserId: activeChatPartner.userId, text }),
    });
    if (res.ok) {
      const data = await res.json();
      setChatMessages((prev) => [...prev, data.message]);
    }
  };

  const handleAddProof = async () => {
    if (!me || !proofTitle.trim()) return;
    const card: TractionCardDto = {
      id: `manual-${Date.now()}`,
      title: proofTitle.trim(),
      metric: proofMetric.trim(),
      description: proofDesc.trim(),
      verified: false,
      source: "manual",
    };
    const ok = await saveProfilePatch(
      { tractionCards: [card, ...(me.tractionCards || [])] },
      "Proof of work added to your dossier."
    );
    if (ok) {
      setProofTitle("");
      setProofMetric("");
      setProofDesc("");
      setAddingProof(false);
    }
  };

  const handleAddStealthDomain = async () => {
    if (!me) return;
    const clean = domainInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^@/, "")
      .split("/")[0];
    if (!clean.includes(".") || clean.length < 4) {
      notify("Enter a valid corporate domain like razorpay.com");
      return;
    }
    const next = Array.from(new Set([...(me.stealthDomains || []), clean]));
    const ok = await saveProfilePatch(
      { stealthDomains: next },
      `Added @${clean} to your employer domain shield.`
    );
    if (ok) setDomainInput("");
  };

  const handleRemoveStealthDomain = async (domain: string) => {
    if (!me) return;
    await saveProfilePatch(
      { stealthDomains: (me.stealthDomains || []).filter((d) => d !== domain) },
      `Removed @${domain} from domain shield.`
    );
  };

  const copyShareUrl = () => {
    if (!me) return;
    const url = `${window.location.origin}/founders/${me.handle}`;
    navigator.clipboard.writeText(url);
    notify(`Copied public dossier link: /founders/${me.handle}`);
  };

  if (loading && !me) {
    return (
      <div className="rounded-3xl border border-[#E9E3D8] bg-[#FAF8F3] p-10 text-center text-sm text-[#565C68]">
        Loading SANKALP Founder Network...
      </div>
    );
  }

  const navTabs = [
    { id: "discover" as const, label: "Discover", icon: Compass },
    { id: "dossier" as const, label: "Dossier", icon: Briefcase },
    {
      id: "pitches" as const,
      label: incoming.length > 0 ? `Pitches (${incoming.length})` : "Pitches",
      shortLabel: "Pitches",
      badge: incoming.length,
      icon: Handshake,
    },
    { id: "vault" as const, label: "Vault", icon: Shield },
    ...(capabilities?.hasTrustConsole
      ? [{ id: "governance" as const, label: "Trust & RBAC", shortLabel: "RBAC", icon: UserCheck }]
      : []),
  ];

  return (
    <div className="min-h-[85vh] rounded-none border-0 bg-[#FAF8F3] pb-24 text-[#181A1F] sm:rounded-3xl sm:border sm:border-[#E9E3D8] sm:pb-6 sm:shadow-sm">
      {/* Shared SANKALP / Founder Network Executive Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E3D8] bg-white/95 px-4 py-3.5 sm:rounded-t-3xl sm:px-6 sm:py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-extrabold tracking-[0.07em] text-[#181A1F] sm:text-base">
              SANKALP
            </span>
            <span className="h-3.5 w-px bg-[#D9C7A7]" />
            <span className="font-serif text-xs italic text-[#565C68] sm:text-sm">
              Founder Network
            </span>
          </div>
          {capabilities && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#565C68]">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F4ECE0] px-2 py-0.5 font-semibold text-[#7B5B27]">
                <ShieldCheck className="h-3 w-3" />
                {capabilities.roleLabel}
              </span>
              <span className="hidden sm:inline">
                Pitches:{" "}
                <strong>
                  {capabilities.maxActivePitches === null
                    ? "Unlimited"
                    : `${sent.length}/${capabilities.maxActivePitches}`}
                </strong>
              </span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">
                Stealth:{" "}
                <strong>
                  {capabilities.maxStealthDomains === null
                    ? "Unlimited"
                    : `${me?.stealthDomains?.length ?? 0}/${capabilities.maxStealthDomains}`}
                </strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {me && (
            <Link
              href={`/founders/${me.handle}`}
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#7B5B27] hover:bg-[#FBF7EE]"
            >
              <span>/@{me.handle}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <a
            href="https://sankalp-founders.netlify.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-[#8E6B32] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#7B5B27] sm:px-3.5 sm:text-xs"
          >
            Android App ↗
          </a>
        </div>
      </header>

      {/* Desktop Warm-Sand Navigation Tabs (hidden on mobile where sticky bottom nav takes over) */}
      <nav className="hidden md:flex flex-wrap items-center gap-1.5 border-b border-[#E9E3D8] bg-white px-6 py-2.5">
        {navTabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-[#F3ECE0] text-[#181A1F] ring-1 ring-[#D9C7A7]"
                  : "text-[#565C68] hover:bg-[#FAF8F3] hover:text-[#181A1F]"
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? "text-[#8E6B32]" : "text-[#868C98]"}`}
              />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <div className="p-4 sm:p-6">
        {toast && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-[#D9C7A7] bg-[#FBF7EE] px-4 py-2.5 text-sm font-medium text-[#7B5B27]">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* ── TAB 1: DISCOVER ("Find your co-founder") ───────────────────── */}
        {tab === "discover" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#181A1F]">
                  Find your co-founder
                </h1>
                <p className="mt-1 text-sm text-[#565C68]">
                  Meet builders who complement your strengths across startup verticals.
                </p>
              </div>

              {/* Swipe Deck ↔ Grid View Switcher */}
              <div className="inline-flex rounded-xl border border-[#E9E3D8] bg-white p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => setDiscoverView("swipe")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    discoverView === "swipe"
                      ? "bg-[#8E6B32] text-white shadow-xs"
                      : "text-[#565C68] hover:text-[#181A1F]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Swipe Deck
                </button>
                <button
                  type="button"
                  onClick={() => setDiscoverView("grid")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    discoverView === "grid"
                      ? "bg-[#8E6B32] text-white shadow-xs"
                      : "text-[#565C68] hover:text-[#181A1F]"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Grid ({founders.length})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#868C98]" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search skills, industries, or ideas"
                  className="w-full rounded-xl border border-[#E9E3D8] bg-[#F3EFE6] py-2.5 pl-10 pr-4 text-sm text-[#181A1F] placeholder-[#868C98] focus:border-[#8E6B32] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
                  showFilters || roleFilter || stageFilter
                    ? "border-[#8E6B32] bg-[#F4ECE0] text-[#7B5B27]"
                    : "border-[#D9C7A7] bg-white text-[#8E6B32]"
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
              </button>
            </div>

            {showFilters && (
              <div className="grid gap-3 rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:grid-cols-3">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm text-[#181A1F]"
                >
                  <option value="">All Roles</option>
                  {ARCHETYPES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm text-[#181A1F]"
                >
                  <option value="">All Stages</option>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setVertical("All");
                    setRoleFilter("");
                    setStageFilter("");
                    setSearchQuery("");
                  }}
                  className="rounded-xl border border-[#E9E3D8] px-3 py-2 text-sm font-semibold text-[#565C68] hover:bg-[#FAF8F3]"
                >
                  Reset filters
                </button>
              </div>
            )}

            {/* Vertical Chips (horizontally scrollable on mobile, clean wrap on desktop) */}
            <div className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              {VERTICALS.map((v) => {
                const active = vertical === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVertical(v)}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? "bg-[#8E6B32] text-white shadow-xs"
                        : "border border-[#E9E3D8] bg-white text-[#181A1F] hover:border-[#D9C7A7]"
                    }`}
                  >
                    {v === "Climate & EV" ? "Climate" : v}
                  </button>
                );
              })}
            </div>

            {/* Loading shimmer when switching vertical or searching */}
            {discoverLoading && founders.length === 0 && (
              <div className="grid gap-4 md:grid-cols-2">
                {[0, 1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-52 animate-pulse rounded-2xl border border-[#E9E3D8] bg-white/80 p-5"
                  />
                ))}
              </div>
            )}

            {/* SWIPE DECK MODE */}
            {!discoverLoading &&
              discoverView === "swipe" &&
              (founders.length > 0 || sampleFounders.length > 0) && (
                <div className="pt-1 pb-2">
                  <FounderSwipeDeck
                    founders={founders.length > 0 ? founders : sampleFounders}
                    onInspect={(f) => setInspectFounder(f)}
                    onPitch={(f) => setPitchTarget(f)}
                    onNotify={notify}
                  />
                </div>
              )}

            {/* GRID MODE: Real S.A.N.K.A.L.P. Ranked Builders & Founders */}
            {!discoverLoading && discoverView === "grid" && founders.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#565C68]">
                    RANKED PROFILES ({founders.length})
                  </span>
                  <span className="text-[11px] font-semibold text-[#8E6B32]">
                    Sorted by compatibility
                  </span>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {founders.map((f) => (
                    <FounderCard
                      key={f.userId}
                      founder={f}
                      onInspect={() => setInspectFounder(f)}
                      onPitch={() => setPitchTarget(f)}
                      onOpenChat={() => {
                        setTab("pitches");
                        setPitchSection("chats");
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* GRID MODE: Clearly labeled SAMPLE PROFILES ⓘ fallback when a vertical room is empty or sparse */}
            {!discoverLoading &&
              discoverView === "grid" &&
              founders.length < 4 &&
              sampleFounders.length > 0 && (
              <div className="space-y-3 pt-1">
                {founders.length === 0 && (
                  <div className="rounded-2xl border border-[#E9E3D8] bg-white px-4 py-3 text-xs text-[#565C68]">
                    No live S.A.N.K.A.L.P. founders have listed in{" "}
                    <span className="font-semibold text-[#181A1F]">
                      {vertical === "All" ? "this filter" : vertical}
                    </span>{" "}
                    yet. Explore curated sample dossiers below or switch to{" "}
                    <button
                      type="button"
                      onClick={() => setVertical("All")}
                      className="font-semibold text-[#8E6B32] underline underline-offset-2"
                    >
                      All verticals
                    </button>
                    .
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#868C98]">
                    <span>SAMPLE PROFILES ({sampleFounders.length})</span>
                    <button
                      type="button"
                      onClick={() => setShowSampleInfo((v) => !v)}
                      aria-label="About sample profiles"
                      className="inline-flex items-center text-[#868C98] hover:text-[#8E6B32]"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {showSampleInfo && (
                  <div className="rounded-xl border border-[#D9C7A7] bg-[#FBF7EE] px-3.5 py-2.5 text-xs text-[#7B5B27]">
                    Sample profiles illustrate what verified founder dossiers look like in sparse
                    vertical rooms. Live S.A.N.K.A.L.P. members always appear first above and can be
                    pitched directly.
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {sampleFounders.map((f) => (
                    <FounderCard
                      key={f.userId}
                      founder={f}
                      onInspect={() => setInspectFounder(f)}
                      onPitch={() =>
                        notify(
                          "This is a sample preview profile. Pitch live S.A.N.K.A.L.P. founders above!"
                        )
                      }
                      onOpenChat={() => {}}
                    />
                  ))}
                </div>
              </div>
            )}

            {!discoverLoading && founders.length === 0 && sampleFounders.length === 0 && (
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-10 text-center">
                <p className="text-base font-semibold text-[#181A1F]">
                  No founders match this filter combination
                </p>
                <p className="mt-1 text-sm text-[#565C68]">
                  Try clearing your search or switching to All verticals.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setVertical("All");
                    setRoleFilter("");
                    setStageFilter("");
                    setSearchQuery("");
                  }}
                  className="mt-4 rounded-full border border-[#D9C7A7] bg-white px-5 py-2 text-xs font-semibold text-[#8E6B32] hover:bg-[#FBF7EE]"
                >
                  Reset room filters
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: YOUR DOSSIER ─────────────────────────────────────────── */}
        {tab === "dossier" && me && (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold tracking-tight text-[#181A1F]">
                Your dossier
              </h1>
              <Link
                href={`/founders/${me.handle}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#8E6B32] hover:bg-[#FBF7EE]"
              >
                Public Resume <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Profile Summary & Progress Card */}
            <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E9E3D8] bg-[#F3EFE6] text-lg font-bold text-[#8E6B32]">
                  {me.avatarUrl ? (
                    <img
                      src={me.avatarUrl}
                      alt={me.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(me.fullName)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold text-[#181A1F]">{me.fullName}</h2>
                  <p className="text-sm text-[#565C68]">{me.archetype}</p>
                  <p className="mt-0.5 text-xs text-[#868C98]">{me.headline}</p>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#565C68]">Profile progress</span>
                  <span className="font-bold text-[#8E6B32]">{profileStrength}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F3EFE6]">
                  <div
                    className="h-full rounded-full bg-[#8E6B32] transition-all"
                    style={{ width: `${profileStrength}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingDossier((v) => !v)}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#8E6B32] py-2.5 text-sm font-semibold text-white hover:bg-[#7B5B27]"
              >
                {editingDossier ? "Close editor" : "Complete profile"}{" "}
                <ArrowRight className="h-4 w-4" />
              </button>

              {editingDossier && (
                <DossierInlineEditor
                  profile={me}
                  onSave={async (patch) => {
                    const ok = await saveProfilePatch(patch, "Dossier updated.");
                    if (ok) setEditingDossier(false);
                  }}
                />
              )}
            </section>

            {/* Cloudinary Photo & Swipe Gallery Uploader */}
            <FounderPhotoUploader
              avatarUrl={me.avatarUrl}
              coverPhotoUrl={me.coverPhotoUrl}
              galleryPhotos={me.galleryPhotos}
              onSavePhotos={async (patch) => {
                await saveProfilePatch(patch, "Founder photos updated on Cloudinary.");
              }}
            />

            {/* Startup Thesis Card */}
            <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#181A1F]">Startup thesis</h3>
                <button
                  type="button"
                  onClick={() => setEditingDossier(true)}
                  className="rounded-lg p-1.5 text-[#8E6B32] hover:bg-[#F4ECE0]"
                  aria-label="Edit thesis"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#565C68]">
                {me.thesis || "Tools that help teams build, validate, and ship enduring products together."}
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F4EC] px-3 py-1 text-xs font-semibold text-[#157A52]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {me.stage}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E9E3D8] bg-[#F4F1EB] px-3 py-1 text-xs font-semibold text-[#3E4450]">
                  Seeking {(me.lookingForRoles || [])[0] || "co-founder"}
                </span>
              </div>
            </section>

            {/* Proof of Work & Skills Card */}
            <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#181A1F]">Proof of work</h3>
                <button
                  type="button"
                  onClick={handleImportSankalp}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E6B32] hover:underline"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Import S.A.N.K.A.L.P. proof
                </button>
              </div>

              {(me.tractionCards || []).length > 0 && (
                <div className="mt-3 space-y-2">
                  {me.tractionCards.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            c.verified ? "text-[#157A52]" : "text-[#8E6B32]"
                          }`}
                        />
                        <div>
                          <div className="text-sm font-semibold text-[#181A1F]">{c.title}</div>
                          {c.metric && (
                            <div className="text-xs font-semibold text-[#8E6B32]">{c.metric}</div>
                          )}
                          {c.description && (
                            <p className="mt-0.5 text-xs text-[#565C68]">{c.description}</p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          saveProfilePatch(
                            { tractionCards: me.tractionCards.filter((x) => x.id !== c.id) },
                            "Removed proof block."
                          )
                        }
                        className="text-[#868C98] hover:text-[#181A1F]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Dashed Add Shipped Project Box */}
              <div className="mt-3 rounded-xl border border-dashed border-[#D9C7A7] bg-[#FAF8F3] p-5 text-center">
                <Package className="mx-auto h-5 w-5 text-[#8E6B32]" />
                <div className="mt-2 text-sm font-bold text-[#181A1F]">
                  {(me.tractionCards || []).length === 0
                    ? "Add your first shipped project"
                    : "Add another shipped project"}
                </div>
                <p className="mt-0.5 text-xs text-[#565C68]">
                  Share a tangible project or outcome to build credibility.
                </p>

                {addingProof ? (
                  <div className="mx-auto mt-3 max-w-md space-y-2 text-left">
                    <input
                      value={proofTitle}
                      onChange={(e) => setProofTitle(e.target.value)}
                      placeholder="Project or milestone title *"
                      className="w-full rounded-lg border border-[#E9E3D8] bg-white px-3 py-2 text-xs"
                    />
                    <input
                      value={proofMetric}
                      onChange={(e) => setProofMetric(e.target.value)}
                      placeholder="Metric (e.g. 120 paying teams · ₹4L MRR)"
                      className="w-full rounded-lg border border-[#E9E3D8] bg-white px-3 py-2 text-xs"
                    />
                    <textarea
                      value={proofDesc}
                      onChange={(e) => setProofDesc(e.target.value)}
                      rows={2}
                      placeholder="Short impact summary"
                      className="w-full rounded-lg border border-[#E9E3D8] bg-white px-3 py-2 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingProof(false)}
                        className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#565C68]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleAddProof}
                        className="rounded-full bg-[#8E6B32] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Save proof
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingProof(true)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-white px-4 py-1.5 text-xs font-semibold text-[#8E6B32] hover:bg-[#FBF7EE]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add proof
                  </button>
                )}
              </div>

              {(me.skills || []).length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#181A1F]">Skills</span>
                  {me.skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-lg border border-[#E9E3D8] bg-[#F4F1EB] px-2.5 py-1 text-xs font-medium text-[#3E4450]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </section>

            {/* Full-Width Outlined Bronze Share Profile CTA */}
            <button
              type="button"
              onClick={copyShareUrl}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D9C7A7] bg-white py-2.5 text-sm font-semibold text-[#181A1F] hover:bg-[#FBF7EE]"
            >
              <Share2 className="h-4 w-4 text-[#8E6B32]" />
              Share profile (/@{me.handle})
            </button>
          </div>
        )}

        {/* ── TAB 3: PITCHES & SPRINTS ("Conversations that build") ───────── */}
        {tab === "pitches" && (
          <div className="mx-auto max-w-3xl space-y-5">
            <h1 className="text-2xl font-bold tracking-tight text-[#181A1F]">
              Conversations that build
            </h1>

            <div className="grid grid-cols-3 rounded-2xl border border-[#E9E3D8] bg-white p-1">
              {[
                { id: "pitches" as const, label: `Pitches (${incoming.length + sent.length})` },
                { id: "chats" as const, label: `Chats (${matches.length})` },
                { id: "sprints" as const, label: "Sprints" },
              ].map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setPitchSection(seg.id)}
                  className={`rounded-xl py-2 text-xs font-semibold transition-colors ${
                    pitchSection === seg.id
                      ? "bg-[#F4ECE0] text-[#7B5B27] ring-1 ring-[#D9C7A7]"
                      : "text-[#565C68] hover:text-[#181A1F]"
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            {pitchSection === "pitches" && (
              <>
                {incoming.length === 0 && sent.length === 0 ? (
                  <div className="py-8 text-center">
                    <MessageSquare className="mx-auto h-10 w-10 text-[#8E6B32]" />
                    <h2 className="mt-3 text-lg font-bold text-[#181A1F]">
                      Start your first conversation
                    </h2>
                    <p className="mt-1 text-sm text-[#565C68]">
                      Find a complementary founder and send a focused pitch.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("discover")}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#8E6B32] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#7B5B27]"
                    >
                      Explore founders <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {incoming.map((p) => (
                      <div
                        key={p._id}
                        className="rounded-2xl border border-[#D9C7A7] bg-white p-5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-[#181A1F]">
                              {p.otherProfile?.fullName || "Founder"}
                            </h3>
                            <p className="text-xs text-[#565C68]">
                              {p.otherProfile?.archetype} · {p.vertical}
                            </p>
                          </div>
                          <span className="rounded-full bg-[#E3F4EC] px-2.5 py-1 text-xs font-bold text-[#157A52]">
                            {p.compatibilityScore}% fit
                          </span>
                        </div>
                        <div className="mt-3 space-y-2 text-xs">
                          <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3">
                            <div className="font-bold uppercase text-[#8E6B32]">Why thesis aligns</div>
                            <p className="mt-1 text-[#181A1F]">{p.whyAlign}</p>
                          </div>
                          <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3">
                            <div className="font-bold uppercase text-[#8E6B32]">What they bring</div>
                            <p className="mt-1 text-[#181A1F]">{p.whatIBring}</p>
                          </div>
                        </div>
                        <div className="mt-4 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handlePitchAction(p._id, "decline")}
                            className="rounded-full border border-[#E9E3D8] px-4 py-1.5 text-xs font-semibold text-[#565C68]"
                          >
                            Pass
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePitchAction(p._id, "accept")}
                            className="rounded-full bg-[#8E6B32] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                          >
                            Accept &amp; chat →
                          </button>
                        </div>
                      </div>
                    ))}

                    {sent.map((p) => (
                      <div
                        key={p._id}
                        className="rounded-2xl border border-[#E9E3D8] bg-white p-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#181A1F]">
                            {p.otherProfile?.fullName || "Founder"}
                          </span>
                          <span className="rounded-full bg-[#F4ECE0] px-2.5 py-0.5 text-xs font-semibold text-[#7B5B27]">
                            {p.compatibilityScore}% fit · Pending
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-[#565C68]">{p.whyAlign}</p>
                        <div className="mt-2 text-right">
                          <button
                            type="button"
                            onClick={() => handlePitchAction(p._id, "withdraw")}
                            className="text-xs font-semibold text-[#868C98] hover:text-red-600"
                          >
                            Withdraw pitch
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {pitchSection === "chats" && (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2.5">
                  {matches.length === 0 ? (
                    <div className="rounded-2xl border border-[#E9E3D8] bg-white p-6 text-center text-sm text-[#565C68]">
                      Accept an incoming pitch to unlock direct founder chat.
                    </div>
                  ) : (
                    matches.map((m) =>
                      m.otherProfile ? (
                        <button
                          key={m._id}
                          type="button"
                          onClick={() => openChat(m.otherProfile!)}
                          className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition-colors ${
                            activeChatPartner?.userId === m.otherProfile.userId
                              ? "border-[#8E6B32] bg-[#FBF7EE]"
                              : "border-[#E9E3D8] bg-white hover:bg-[#FAF8F3]"
                          }`}
                        >
                          <div>
                            <div className="font-bold text-[#181A1F]">
                              {m.otherProfile.fullName}
                            </div>
                            <div className="text-xs text-[#565C68]">
                              {m.otherProfile.primaryVertical} · {m.compatibilityScore}% fit
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 text-[#868C98]" />
                        </button>
                      ) : null
                    )
                  )}
                </div>

                <div className="flex min-h-[300px] flex-col justify-between rounded-2xl border border-[#E9E3D8] bg-white p-4">
                  {activeChatPartner ? (
                    <>
                      <div className="border-b border-[#E9E3D8] pb-2.5">
                        <div className="font-bold text-[#181A1F]">
                          {activeChatPartner.fullName}
                        </div>
                        <div className="text-xs text-[#157A52]">
                          {activeChatPartner.primaryVertical} · {activeChatPartner.archetype}
                        </div>
                      </div>
                      <div className="my-3 flex-1 space-y-2 overflow-y-auto max-h-64">
                        {chatMessages.length === 0 ? (
                          <p className="text-xs text-[#868C98]">
                            Say hello and align on a 7-day validation goal.
                          </p>
                        ) : (
                          chatMessages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs ${
                                msg.mine
                                  ? "ml-auto bg-[#8E6B32] text-white"
                                  : "bg-[#FAF8F3] text-[#181A1F] border border-[#E9E3D8]"
                              }`}
                            >
                              {msg.text}
                            </div>
                          ))
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && sendChatMessage()}
                          placeholder="Write a message..."
                          className="flex-1 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={sendChatMessage}
                          className="rounded-xl bg-[#8E6B32] px-3.5 py-2 text-white hover:bg-[#7B5B27]"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="m-auto text-center text-xs text-[#868C98]">
                      Select a matched co-founder to view messages.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Warm Sand "Try a 7-day sprint" Card (always visible on Pitches/Sprints) */}
            <section className="rounded-2xl border border-[#E8DFCF] bg-[#F4ECE0]/75 p-5">
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-5 w-5 text-[#8E6B32]" />
                <div>
                  <h3 className="text-base font-bold text-[#181A1F]">Try a 7-day sprint</h3>
                  <p className="mt-0.5 text-xs text-[#565C68]">
                    Agree on one goal. Build together. Review the fit before splitting equity.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold text-[#181A1F]">
                {[
                  { n: "1", label: "Connect" },
                  { n: "2", label: "Define a goal" },
                  { n: "3", label: "Collaborate" },
                ].map((step) => (
                  <div key={step.n} className="inline-flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E4D6BE] text-[11px] font-bold text-[#7B5B27]">
                      {step.n}
                    </span>
                    {step.label}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 4: TRUST & PRIVACY VAULT ────────────────────────────────── */}
        {tab === "vault" && me && (
          <div className="mx-auto max-w-3xl space-y-4">
            <h1 className="text-2xl font-bold tracking-tight text-[#181A1F]">
              Trust &amp; privacy
            </h1>

            {/* Card 1: Verification & Identity (with crisp icons & status pills matching mockup) */}
            <section className="divide-y divide-[#E9E3D8] rounded-2xl border border-[#E9E3D8] bg-white">
              <div className="px-5 py-4 text-base font-bold text-[#181A1F]">
                Verification &amp; identity
              </div>
              {[
                {
                  icon: Code2,
                  label: "GitHub identity",
                  status: me.verifiedSources?.github ? "Connected" : "Not connected",
                  kind: me.verifiedSources?.github ? ("ok" as const) : ("neutral" as const),
                  action: () => setTab("dossier"),
                },
                {
                  icon: Layers,
                  label: "Shipped proof",
                  status: "Add evidence",
                  kind: "action" as const,
                  action: handleImportSankalp,
                },
                {
                  icon: Mail,
                  label: `Work email`,
                  sublabel: email,
                  status: me.verifiedSources?.workEmail ? "Verified" : "Not verified",
                  kind: me.verifiedSources?.workEmail ? ("ok" as const) : ("neutral" as const),
                  action: () => notify("Work email verification is reviewed by SANKALP Associates."),
                },
                {
                  icon: BadgeCheck,
                  label: "LinkedIn",
                  status: me.verifiedSources?.linkedin || me.linkedinUrl ? "Connected" : "Not connected",
                  kind:
                    me.verifiedSources?.linkedin || me.linkedinUrl
                      ? ("ok" as const)
                      : ("neutral" as const),
                  action: () => setTab("dossier"),
                },
              ].map((item) => {
                const RowIcon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.action}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm transition-colors hover:bg-[#FAF8F3]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] text-[#181A1F]">
                        <RowIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium text-[#181A1F]">{item.label}</div>
                        {item.sublabel && (
                          <div className="truncate text-xs text-[#868C98]">{item.sublabel}</div>
                        )}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold">
                      {item.kind === "ok" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F4EC] px-2.5 py-0.5 text-[#157A52]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {item.status}
                        </span>
                      )}
                      {item.kind === "action" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F4ECE0] px-2.5 py-0.5 text-[#8E6B32]">
                          <PlusCircle className="h-3.5 w-3.5" />
                          {item.status}
                        </span>
                      )}
                      {item.kind === "neutral" && (
                        <span className="inline-flex items-center gap-1 text-[#868C98] font-medium">
                          <Circle className="h-3.5 w-3.5" />
                          {item.status}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 text-[#868C98]" />
                    </span>
                  </button>
                );
              })}
            </section>

            {/* Card 2: Privacy & Discovery */}
            <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
              <h3 className="text-base font-bold text-[#181A1F]">Privacy &amp; discovery</h3>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm font-medium text-[#181A1F]">
                  <Eye className="h-4 w-4 text-[#565C68]" />
                  Discovery visibility
                </div>
                <div className="inline-flex rounded-xl border border-[#E9E3D8] bg-[#F3EFE6] p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => saveProfilePatch({ isListed: true }, "Discovery visibility set to Visible.")}
                    className={`rounded-lg px-3 py-1 transition-colors ${
                      me.isListed
                        ? "bg-white text-[#7B5B27] shadow-sm ring-1 ring-[#D9C7A7]"
                        : "text-[#565C68]"
                    }`}
                  >
                    ● Visible
                  </button>
                  <button
                    type="button"
                    onClick={() => saveProfilePatch({ isListed: false }, "Discovery visibility set to Limited.")}
                    className={`rounded-lg px-3 py-1 transition-colors ${
                      !me.isListed
                        ? "bg-white text-[#7B5B27] shadow-sm ring-1 ring-[#D9C7A7]"
                        : "text-[#565C68]"
                    }`}
                  >
                    Limited
                  </button>
                </div>
              </div>

              <div className="my-4 h-px bg-[#E9E3D8]" />

              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#565C68]" />
                  <div>
                    <div className="text-sm font-semibold text-[#181A1F]">
                      Employer domain shield
                    </div>
                    <p className="text-xs text-[#565C68]">
                      Limits Founder Network discovery for matching corporate domains (
                      {capabilities?.maxStealthDomains === null
                        ? "Unlimited for your role"
                        : `up to ${capabilities?.maxStealthDomains ?? 1} for ${capabilities?.roleLabel}`}
                      ). Note: domain filtering limits in-app discovery, but cannot guarantee an
                      employer will never visit a public URL. Manage separate card &amp; portfolio
                      visibility in{" "}
                      <Link href="/identity" className="font-semibold text-[#8E6B32] underline">
                        Identity &amp; Workspaces
                      </Link>
                      .
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddStealthDomain()}
                    placeholder="Hide from domain (e.g. razorpay.com)"
                    className="flex-1 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-xs text-[#181A1F] focus:border-[#8E6B32] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddStealthDomain}
                    className="rounded-xl bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                  >
                    Shield
                  </button>
                </div>
                {(me.stealthDomains || []).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {me.stealthDomains!.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E9E3D8] bg-[#F4F1EB] px-3 py-1 text-xs font-medium text-[#181A1F]"
                      >
                        @{d}
                        <button type="button" onClick={() => handleRemoveStealthDomain(d)}>
                          <X className="h-3.5 w-3.5 text-[#565C68]" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Card 3: Smart Role-Aware Founder Pro / Executive Access Card */}
            {capabilities?.maxActivePitches === null ? (
              <section className="rounded-2xl border border-[#D9C7A7] bg-[#FBF7EE] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-base font-bold text-[#181A1F]">
                    <Crown className="h-4 w-4 text-[#8E6B32]" />
                    {capabilities.isPro ? "Founder Pro" : "Executive Access"}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F4EC] px-2.5 py-0.5 text-xs font-bold text-[#157A52]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Included with {capabilities.roleLabel}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#565C68]">
                  Your account has unlimited focused pitches, unlimited employer domain shields, and priority vertical discovery enabled automatically.
                </p>
              </section>
            ) : (
              <section className="rounded-2xl border border-[#D9C7A7] bg-[#FBF7EE] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-base font-bold text-[#181A1F]">
                    <Crown className="h-4 w-4 text-[#8E6B32]" />
                    Founder Pro
                  </div>
                  <span className="text-sm font-bold text-[#8E6B32]">₹799 / month</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#565C68]">
                    More introductions. Unlimited stealth domains &amp; advanced discovery controls.
                  </p>
                  <Link
                    href="/settings"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                  >
                    View plan <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </section>
            )}

            {/* Card 4: Clean Personal Account Access & Quotas (no internal admin table leaked to users!) */}
            {capabilities && (
              <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4ECE0] text-[#8E6B32]">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#181A1F]">Your account access</h3>
                      <p className="text-xs text-[#565C68]">
                        Signed in as{" "}
                        <strong className="text-[#181A1F]">{capabilities.roleLabel}</strong>
                      </p>
                    </div>
                  </div>
                  {capabilities.hasTrustConsole && (
                    <button
                      type="button"
                      onClick={() => setTab("governance")}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-[#FBF7EE] px-4 py-1.5 text-xs font-semibold text-[#7B5B27] hover:bg-[#F4ECE0]"
                    >
                      Open Trust &amp; RBAC <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3.5 py-3">
                    <div className="text-[11px] font-semibold text-[#868C98]">Active pitches</div>
                    <div className="mt-0.5 text-sm font-bold text-[#181A1F] tabular-nums">
                      {capabilities.maxActivePitches === null
                        ? "Unlimited"
                        : `${sent.length} / ${capabilities.maxActivePitches} used`}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3.5 py-3">
                    <div className="text-[11px] font-semibold text-[#868C98]">Stealth domains</div>
                    <div className="mt-0.5 text-sm font-bold text-[#181A1F] tabular-nums">
                      {capabilities.maxStealthDomains === null
                        ? "Unlimited"
                        : `${me.stealthDomains?.length ?? 0} / ${capabilities.maxStealthDomains} used`}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3.5 py-3">
                    <div className="text-[11px] font-semibold text-[#868C98]">Trust scope</div>
                    <div className="mt-0.5 text-sm font-bold text-[#157A52]">
                      {capabilities.canManageRoles
                        ? "Full Governance"
                        : capabilities.canModerateListings
                          ? "Moderation & Verify"
                          : capabilities.canVerifyFounders
                            ? "Badge Verification"
                            : "Verified Builder"}
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {/* ── TAB 5: GOVERNANCE & RBAC TRUST CONSOLE (ADMIN ROLES ONLY) ───── */}
        {tab === "governance" && capabilities?.hasTrustConsole && me && (
          <FounderTrustConsole
            capabilities={capabilities}
            currentUserId={me.userId}
          />
        )}
      </div>

      {/* Inspect Founder Modal / Mobile Bottom Sheet */}
      {inspectFounder && (
        <div
          onClick={() => setInspectFounder(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#E9E3D8] bg-[#FAF8F3] p-5 shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D9C7A7] sm:hidden" />
            {resolveFounderPhotos(inspectFounder).length > 0 && (
              <div className="mb-4 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {resolveFounderPhotos(inspectFounder).map((photoUrl) => (
                  <img
                    key={photoUrl}
                    src={photoUrl}
                    alt={inspectFounder.fullName}
                    className="h-36 w-56 shrink-0 rounded-2xl border border-[#E9E3D8] object-cover"
                  />
                ))}
              </div>
            )}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E9E3D8] bg-[#F3EFE6] text-base font-bold text-[#8E6B32]">
                  {inspectFounder.avatarUrl ? (
                    <img
                      src={inspectFounder.avatarUrl}
                      alt={inspectFounder.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(inspectFounder.fullName)
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#181A1F] sm:text-xl">
                    {inspectFounder.fullName}
                  </h2>
                  <p className="text-xs text-[#565C68]">
                    {inspectFounder.archetype} · {inspectFounder.primaryVertical} · {inspectFounder.city}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectFounder(null)}
                className="rounded-full p-1 text-[#565C68] hover:bg-[#F3EFE6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {inspectFounder.compatibility && (
              <div className="mt-4 rounded-2xl border border-[#E9E3D8] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8E6B32]">
                    Compatibility Breakdown
                  </span>
                  <span className="rounded-full bg-[#E3F4EC] px-2.5 py-0.5 text-xs font-bold text-[#157A52] ring-1 ring-[#C2E7D5]">
                    {inspectFounder.compatibility.total}% fit
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#565C68]">
                  {inspectFounder.compatibility.summary}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2.5 text-[11px]">
                  {[
                    { label: "Role Fit", val: inspectFounder.compatibility.roleFit, max: 35 },
                    { label: "Vertical", val: inspectFounder.compatibility.verticalFit, max: 30 },
                    { label: "Commitment", val: inspectFounder.compatibility.commitmentFit, max: 20 },
                    { label: "Stage & Geo", val: inspectFounder.compatibility.stageGeoFit, max: 15 },
                  ].map((bar) => (
                    <div key={bar.label}>
                      <div className="flex justify-between text-[#565C68]">
                        <span>{bar.label}</span>
                        <span className="font-semibold text-[#181A1F] tabular-nums">
                          {bar.val}/{bar.max}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F3EFE6]">
                        <div
                          className="h-full rounded-full bg-[#8E6B32]"
                          style={{ width: `${Math.min(100, (bar.val / bar.max) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3.5 rounded-2xl border border-[#E9E3D8] bg-white p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#8E6B32]">
                Startup Thesis {inspectFounder.startupName ? `· ${inspectFounder.startupName}` : ""}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#181A1F]">
                {inspectFounder.thesis || inspectFounder.headline}
              </p>
            </div>

            {(inspectFounder.tractionCards || []).length > 0 && (
              <div className="mt-3.5 rounded-2xl border border-[#E9E3D8] bg-white p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#8E6B32]">
                  Proof of Work
                </div>
                <div className="mt-2.5 space-y-2">
                  {inspectFounder.tractionCards.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-[#181A1F]">{t.title}</span>
                        {t.metric && (
                          <span className="text-[11px] font-bold text-[#157A52]">{t.metric}</span>
                        )}
                      </div>
                      {t.description && (
                        <p className="mt-1 text-xs text-[#565C68]">{t.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(inspectFounder.skills || []).length > 0 && (
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {inspectFounder.skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-lg border border-[#E9E3D8] bg-white px-2.5 py-1 text-xs font-medium text-[#3E4450]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {!inspectFounder.isSample && (
                <Link
                  href={`/founders/${inspectFounder.handle}`}
                  target="_blank"
                  className="rounded-full border border-[#D9C7A7] bg-white px-4 py-2 text-xs font-semibold text-[#181A1F]"
                >
                  Public Dossier ↗
                </Link>
              )}
              {inspectFounder.isSample ? (
                <button
                  type="button"
                  onClick={() => setInspectFounder(null)}
                  className="rounded-full bg-[#8E6B32] px-5 py-2 text-xs font-semibold text-white"
                >
                  Close Preview
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectFounder;
                    setInspectFounder(null);
                    setPitchTarget(target);
                  }}
                  className="rounded-full bg-[#8E6B32] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                >
                  Send focused pitch →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Structured 3-Prompt Pitch Modal / Mobile Bottom Sheet */}
      {pitchTarget && (
        <div
          onClick={() => setPitchTarget(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl border border-[#E9E3D8] bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D9C7A7] sm:hidden" />
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#8E6B32]">
                  Focused Co-Founder Pitch
                </div>
                <h2 className="text-xl font-bold text-[#181A1F]">
                  Pitch {pitchTarget.fullName}
                </h2>
              </div>
              <button type="button" onClick={() => setPitchTarget(null)}>
                <X className="h-5 w-5 text-[#565C68]" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <textarea
                value={pitchWhy}
                onChange={(e) => setPitchWhy(e.target.value)}
                rows={2}
                placeholder="1. Why our startup thesis aligns *"
                className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3 text-sm focus:border-[#8E6B32] focus:bg-white focus:outline-none"
              />
              <textarea
                value={pitchBring}
                onChange={(e) => setPitchBring(e.target.value)}
                rows={2}
                placeholder="2. Complementary strength I bring *"
                className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3 text-sm focus:border-[#8E6B32] focus:bg-white focus:outline-none"
              />
              <input
                value={pitchAgenda}
                onChange={(e) => setPitchAgenda(e.target.value)}
                placeholder="3. Proposed 15-min call agenda (optional)"
                className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3 text-sm focus:border-[#8E6B32] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSendPitch}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#8E6B32] py-2.5 text-sm font-semibold text-white hover:bg-[#7B5B27]"
              >
                Send focused pitch <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Native-Style Mobile Bottom Navigation Bar (< md screens) */}
      <nav
        aria-label="Founder Network mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E9E3D8] bg-white/95 px-2 py-1.5 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md auto-cols-fr grid-flow-col gap-1">
          {navTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            const badge = "badge" in item ? item.badge : 0;
            const text = "shortLabel" in item && item.shortLabel ? item.shortLabel : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center rounded-xl py-1.5 transition-colors ${
                  active ? "bg-[#F3ECE0] text-[#181A1F]" : "text-[#565C68]"
                }`}
              >
                <span className="relative">
                  <Icon
                    className={`h-5 w-5 ${active ? "text-[#8E6B32]" : "text-[#6B7280]"}`}
                  />
                  {badge ? (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8E6B32] px-1 text-[9px] font-bold text-white">
                      {badge}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`mt-0.5 text-[10.5px] ${
                    active ? "font-bold text-[#181A1F]" : "font-medium text-[#565C68]"
                  }`}
                >
                  {text}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function DossierInlineEditor({
  profile,
  onSave,
}: {
  profile: FounderProfileDto;
  onSave: (patch: Partial<FounderProfileDto>) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [handle, setHandle] = useState(profile.handle);
  const [headline, setHeadline] = useState(profile.headline);
  const [city, setCity] = useState(profile.city);
  const [primaryVertical, setPrimaryVertical] = useState(profile.primaryVertical);
  const [archetype, setArchetype] = useState(profile.archetype);
  const [stage, setStage] = useState(profile.stage);
  const [commitment, setCommitment] = useState(profile.commitment);
  const [thesis, setThesis] = useState(profile.thesis);
  const [skillsText, setSkillsText] = useState((profile.skills || []).join(", "));
  const [seeking, setSeeking] = useState(
    (profile.lookingForRoles || [])[0] || "GTM / Sales / Growth"
  );

  return (
    <div className="mt-4 space-y-3 border-t border-[#E9E3D8] pt-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name"
          className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
        />
        <input
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder="Public handle"
          className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
        />
      </div>
      <input
        value={headline}
        onChange={(e) => setHeadline(e.target.value)}
        placeholder="Headline (e.g. Building Syncro Desktop & SANKALP)"
        className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <select
          value={primaryVertical}
          onChange={(e) => setPrimaryVertical(e.target.value)}
          className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
        >
          {VERTICALS.filter((v) => v !== "All").map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={archetype}
          onChange={(e) => setArchetype(e.target.value)}
          className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
        >
          {ARCHETYPES.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <select
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
        >
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={commitment}
          onChange={(e) => setCommitment(e.target.value)}
          className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
        >
          {COMMITMENTS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
        />
      </div>
      <select
        value={seeking}
        onChange={(e) => setSeeking(e.target.value)}
        className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
      >
        {ARCHETYPES.map((a) => (
          <option key={a} value={a}>
            Seeking: {a}
          </option>
        ))}
      </select>
      <textarea
        value={thesis}
        onChange={(e) => setThesis(e.target.value)}
        rows={3}
        placeholder="Startup thesis"
        className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3"
      />
      <input
        value={skillsText}
        onChange={(e) => setSkillsText(e.target.value)}
        placeholder="Skills (comma separated: Next.js, Git automation, AI tools)"
        className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
      />
      <button
        type="button"
        onClick={() =>
          onSave({
            fullName,
            handle,
            headline,
            city,
            primaryVertical,
            archetype,
            stage,
            commitment,
            thesis,
            lookingForRoles: [seeking],
            skills: skillsText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          })
        }
        className="rounded-full bg-[#181A1F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2c303a]"
      >
        Save dossier changes
      </button>
    </div>
  );
}
