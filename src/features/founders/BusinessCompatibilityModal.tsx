"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import {
  scoreFounderCompatibility,
  type FounderCompatibilityBreakdown,
  type TermStatus,
} from "@/lib/founderMatching";
import type { FounderProfileDto } from "./types";
import { initialsOf, resolveFounderPhotos } from "./founderMedia";

type AnalysisLens = "executive" | "execution" | "terms" | "risks";

interface BusinessCompatibilityModalProps {
  viewer: FounderProfileDto | null;
  candidate: FounderProfileDto;
  onClose: () => void;
  onCompleteDossier: () => void;
  onSendPitch: (candidate: FounderProfileDto, prefillAgenda?: string) => void;
}

function RingMeter({ score, label }: { score: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 75 ? "#157A52" : clamped >= 55 ? "#8E6B32" : "#64748B";
  const trackColor =
    clamped >= 75 ? "#E3F4EC" : clamped >= 55 ? "#F2E9D8" : "#E8ECF1";

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth="7"
        />
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold tracking-tight text-[#121620] tabular-nums">
          {clamped}%
        </span>
        <span className="text-[9px] font-bold uppercase tracking-wider text-[#565C68]">
          {label}
        </span>
      </div>
    </div>
  );
}

function TermStatusBadge({ status }: { status: TermStatus }) {
  if (status === "aligned") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F4EC] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#157A52] ring-1 ring-[#C2E7D5]">
        <CheckCircle2 className="h-3 w-3" /> Aligned
      </span>
    );
  }
  if (status === "negotiable") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF4E6] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#9A6010] ring-1 ring-[#F5DFC0]">
        Negotiable
      </span>
    );
  }
  if (status === "gap") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECE9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#B83E2D] ring-1 ring-[#F7CEC7]">
        Gap
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#F3EFE6] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#667085]">
      Not Set
    </span>
  );
}

export function BusinessCompatibilityModal({
  viewer,
  candidate,
  onClose,
  onCompleteDossier,
  onSendPitch,
}: BusinessCompatibilityModalProps) {
  const [lens, setLens] = useState<AnalysisLens>("executive");

  const analysis: FounderCompatibilityBreakdown = useMemo(() => {
    // Recompute locally with complete viewer + candidate dossiers so all 4 business lenses are always live & accurate
    const viewerInput = viewer
      ? {
          archetype: viewer.archetype,
          lookingForRoles: viewer.lookingForRoles || [],
          primaryVertical: viewer.primaryVertical,
          secondaryVerticals: viewer.secondaryVerticals || [],
          commitment: viewer.commitment,
          equityRange: viewer.equityRange,
          stage: viewer.stage,
          city: viewer.city,
          remoteOk: viewer.remoteOk,
          tractionCards: viewer.tractionCards || [],
          experience: viewer.experience || [],
          verifiedSources: viewer.verifiedSources,
        }
      : {
          archetype: "Technical / CTO",
          lookingForRoles: ["GTM / Sales / Growth"],
          primaryVertical: candidate.primaryVertical,
          commitment: "Full-time Now",
          equityRange: "Equal 50/50",
          stage: "Validating Problem",
          city: "Bengaluru",
          remoteOk: true,
        };

    return scoreFounderCompatibility(viewerInput, {
      archetype: candidate.archetype,
      lookingForRoles: candidate.lookingForRoles || [],
      primaryVertical: candidate.primaryVertical,
      secondaryVerticals: candidate.secondaryVerticals || [],
      commitment: candidate.commitment,
      equityRange: candidate.equityRange,
      stage: candidate.stage,
      city: candidate.city,
      remoteOk: candidate.remoteOk,
      tractionCards: candidate.tractionCards || [],
      experience: candidate.experience || [],
      verifiedSources: candidate.verifiedSources,
    });
  }, [viewer, candidate]);

  const photos = resolveFounderPhotos(candidate);
  const highOrMediumRisks = analysis.risks.filter((r) => r.severity !== "low").length;

  const pillars = [
    {
      label: "Role & Execution Complementarity",
      sub: `${analysis.execution.viewerRole} × ${analysis.execution.candidateRole}`,
      val: analysis.roleFit,
      max: 35,
    },
    {
      label: "Market, Vertical & ICP Alignment",
      sub: candidate.primaryVertical,
      val: analysis.verticalFit,
      max: 30,
    },
    {
      label: "Commitment & Equity Philosophy",
      sub: `${candidate.commitment}${candidate.equityRange ? ` · ${candidate.equityRange}` : ""}`,
      val: analysis.commitmentFit,
      max: 20,
    },
    {
      label: "Stage Readiness & Operating Cadence",
      sub: `${candidate.stage} · ${candidate.city}`,
      val: analysis.stageGeoFit,
      max: 15,
    },
  ];

  const tabs: Array<{ id: AnalysisLens; label: string; badge?: number }> = [
    { id: "executive", label: "Executive Fit" },
    { id: "execution", label: "Execution" },
    { id: "terms", label: "Deal Terms" },
    { id: "risks", label: "Risks & Diligence", badge: highOrMediumRisks || undefined },
  ];

  const confidenceTone =
    analysis.confidenceLabel === "Decision-Ready"
      ? "bg-[#E3F4EC] text-[#157A52] ring-[#C2E7D5]"
      : analysis.confidenceLabel === "Moderate Confidence"
        ? "bg-[#FEF4E6] text-[#9A6010] ring-[#F5DFC0]"
        : "bg-[#F3EFE6] text-[#565C68] ring-[#E2D9C8]";

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F131A]/60 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#DDD5C7] bg-[#FAF8F3] shadow-2xl sm:rounded-3xl"
      >
        {/* Top Mobile Grab Handle */}
        <div className="bg-white pt-2.5 sm:hidden">
          <div className="mx-auto h-1 w-10 rounded-full bg-[#D9C7A7]" />
        </div>

        {/* Executive Pair Header */}
        <div className="border-b border-[#E9E3D8] bg-white px-5 pt-4 pb-0 sm:px-6 sm:pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Dual Square-Rounded Founder Portraits (Business-Grade Lockup) */}
              <div className="flex items-center">
                <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-[#181A1F] text-xs font-bold text-[#F3EFE6] shadow-sm ring-1 ring-[#E9E3D8]">
                  {viewer?.avatarUrl ? (
                    <img
                      src={viewer.avatarUrl}
                      alt={viewer.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initialsOf(viewer?.fullName || "You")
                  )}
                </div>
                <div className="-mx-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-[#E9E3D8] bg-[#FAF8F3] text-[#8E6B32] shadow-xs">
                  <ArrowLeftRight className="h-3 w-3" />
                </div>
                <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-[#F3EFE6] text-xs font-bold text-[#8E6B32] shadow-sm ring-1 ring-[#D9C7A7]">
                  {candidate.avatarUrl ? (
                    <img
                      src={candidate.avatarUrl}
                      alt={candidate.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initialsOf(candidate.fullName)
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8E6B32]">
                    Venture Diligence Brief
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${confidenceTone}`}
                  >
                    {analysis.confidenceLabel}
                  </span>
                </div>
                <h2 className="mt-0.5 truncate text-lg font-bold tracking-tight text-[#121620] sm:text-xl">
                  You &amp; {candidate.fullName}
                </h2>
                <p className="truncate text-xs text-[#565C68]">
                  {analysis.execution.viewerRole} × {candidate.archetype} ·{" "}
                  {candidate.primaryVertical}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {!candidate.isSample && (
                <Link
                  href={`/founders/${candidate.handle}`}
                  target="_blank"
                  className="hidden items-center gap-1 rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-2.5 py-1.5 text-[11px] font-semibold text-[#181A1F] hover:border-[#D9C7A7] sm:inline-flex"
                >
                  Dossier
                  <ExternalLink className="h-3 w-3 text-[#8E6B32]" />
                </Link>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close compatibility analysis"
                className="rounded-lg p-1.5 text-[#565C68] hover:bg-[#F3EFE6] hover:text-[#121620]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* 4 Business Analysis Lens Tabs */}
          <div className="mt-4 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((t) => {
              const active = lens === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLens(t.id)}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors ${
                    active
                      ? "text-[#121620]"
                      : "text-[#6B7280] hover:text-[#181A1F]"
                  }`}
                >
                  {t.label}
                  {t.badge ? (
                    <span className="rounded-full bg-[#FDECE9] px-1.5 py-0.5 text-[9.5px] font-bold text-[#B83E2D]">
                      {t.badge}
                    </span>
                  ) : null}
                  {active && (
                    <span className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-[#8E6B32]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Lens Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          {/* ── LENS 1: EXECUTIVE FIT ───────────────────────────────────────── */}
          {lens === "executive" && (
            <>
              {/* Score Ring + Honest Data Confidence */}
              <div className="flex flex-col gap-4 rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:flex-row sm:items-center sm:p-5">
                <RingMeter score={analysis.total} label="Venture Fit" />
                <div className="min-w-0 flex-1">
                  <div className="text-base font-bold text-[#121620]">
                    {analysis.confidenceLabel === "Decision-Ready"
                      ? "High-Confidence Venture Assessment"
                      : analysis.confidenceLabel === "Moderate Confidence"
                        ? "Directional Partnership Estimate"
                        : "Early Diligence Estimate"}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#565C68]">
                    Computed from{" "}
                    <strong className="text-[#121620]">
                      {analysis.comparedCount} of {analysis.totalComparable}
                    </strong>{" "}
                    comparable business diligence fields ({analysis.coveragePct}% coverage).
                    {analysis.excludedFields.length > 0
                      ? " Complete remaining dossier fields to sharpen commercial terms accuracy."
                      : " Both dossiers disclose full commercial & execution context."}
                  </p>
                  {analysis.excludedFields.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onCompleteDossier();
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#8E6B32] underline decoration-[#D9C7A7] underline-offset-4 hover:text-[#6E5021]"
                    >
                      Complete missing dossier fields
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Weighted Business Pillar Breakdown */}
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-[#8E6B32]" />
                    <h3 className="text-sm font-bold text-[#121620]">
                      How the business score adds up
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-[#565C68] tabular-nums">
                    {analysis.total} / 100 pts
                  </span>
                </div>

                <div className="mt-4 space-y-3.5">
                  {pillars.map((p) => {
                    const pct = Math.min(100, Math.round((p.val / p.max) * 100));
                    const barColor =
                      pct >= 75
                        ? "bg-[#157A52]"
                        : pct >= 50
                          ? "bg-[#8E6B32]"
                          : "bg-[#94A3B8]";
                    return (
                      <div key={p.label}>
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-[#121620]">
                              {p.label}
                            </span>
                            <span className="ml-2 hidden text-[11px] text-[#6B7280] sm:inline">
                              · {p.sub}
                            </span>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-[#121620] tabular-nums">
                            {p.val}
                            <span className="font-medium text-[#868C98]">/{p.max}</span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#F3EFE6]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 rounded-xl border border-[#EFE9DE] bg-[#FAF8F3] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#565C68]">
                  {analysis.excludedFields.length > 0 ? (
                    <>
                      <strong className="text-[#121620]">
                        Left out (not yet disclosed by both):
                      </strong>{" "}
                      {analysis.excludedFields.join(", ")}. Unshared fields do not lower your
                      venture fit score.
                    </>
                  ) : (
                    <>
                      <strong className="text-[#157A52]">Complete comparison:</strong> All{" "}
                      {analysis.totalComparable} commercial diligence indicators are present across
                      both dossiers.
                    </>
                  )}
                </div>
              </div>

              {/* Commercial Synergy */}
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-[#157A52]" />
                  <h3 className="text-sm font-bold text-[#121620]">Commercial synergy</h3>
                </div>
                <ul className="mt-3 space-y-2">
                  {analysis.synergies.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-[#374151]"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#157A52]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Pre-Commitment Alignment Preview */}
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="h-4 w-4 text-[#8E6B32]" />
                    <h3 className="text-sm font-bold text-[#121620]">
                      Align on before committing
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLens("risks")}
                    className="text-[11px] font-bold text-[#8E6B32] hover:underline"
                  >
                    Full risk brief →
                  </button>
                </div>
                <ul className="mt-3 space-y-2">
                  {analysis.diligencePrompts.slice(0, 2).map((q) => (
                    <li
                      key={q}
                      className="flex items-start gap-2.5 text-xs leading-relaxed text-[#374151]"
                    >
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8E6B32]" />
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {/* ── LENS 2: EXECUTION & PROOF ───────────────────────────────────── */}
          {lens === "execution" && (
            <>
              {/* Functional Split Matrix */}
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-[#8E6B32]" />
                    <h3 className="text-sm font-bold text-[#121620]">
                      Operating Capability Split
                    </h3>
                  </div>
                  {analysis.execution.isMutualComplementary ? (
                    <span className="rounded-full bg-[#E3F4EC] px-2.5 py-0.5 text-[10.5px] font-bold text-[#157A52] ring-1 ring-[#C2E7D5]">
                      Mutual Complementarity
                    </span>
                  ) : analysis.execution.isRoleOverlap ? (
                    <span className="rounded-full bg-[#FDECE9] px-2.5 py-0.5 text-[10.5px] font-bold text-[#B83E2D] ring-1 ring-[#F7CEC7]">
                      Same-Role Overlap
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#FEF4E6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#9A6010] ring-1 ring-[#F5DFC0]">
                      Adjacent Lanes
                    </span>
                  )}
                </div>

                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Your Ownership Lane
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#121620]">
                      {analysis.execution.viewerRole}
                    </div>
                    <div className="mt-1 text-[11.5px] text-[#565C68]">
                      Seeking:{" "}
                      {(viewer?.lookingForRoles || []).length > 0
                        ? viewer!.lookingForRoles.join(", ")
                        : "Co-founder"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#D9C7A7] bg-[#FBF8F1] p-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8E6B32]">
                      {candidate.fullName.split(" ")[0]}&apos;s Ownership Lane
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#121620]">
                      {candidate.archetype}
                    </div>
                    <div className="mt-1 text-[11.5px] text-[#565C68]">
                      Seeking:{" "}
                      {(candidate.lookingForRoles || []).length > 0
                        ? candidate.lookingForRoles.join(", ")
                        : "Complementary partner"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Venture Thesis & Uploaded Visuals */}
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#8E6B32]">
                  Startup Thesis {candidate.startupName ? `· ${candidate.startupName}` : ""}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#181A1F]">
                  {candidate.thesis || candidate.headline}
                </p>

                {photos.length > 0 && (
                  <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {photos.map((url) => (
                      <img
                        key={url}
                        src={url}
                        alt={candidate.fullName}
                        className="h-32 w-48 shrink-0 rounded-xl border border-[#E9E3D8] object-cover"
                      />
                    ))}
                  </div>
                )}

                {(candidate.skills || []).length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {candidate.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-2.5 py-1 text-[11px] font-medium text-[#374151]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Verified Proof & External Signals */}
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#157A52]" />
                    <h3 className="text-sm font-bold text-[#121620]">
                      Verified Proof of Work &amp; Credentials
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.execution.verifiedBadges.length > 0 ? (
                      analysis.execution.verifiedBadges.map((b) => (
                        <span
                          key={b}
                          className="rounded-full bg-[#E3F4EC] px-2 py-0.5 text-[10px] font-bold text-[#157A52]"
                        >
                          {b}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-full bg-[#F3EFE6] px-2 py-0.5 text-[10px] font-semibold text-[#667085]">
                        Self-Reported Dossier
                      </span>
                    )}
                  </div>
                </div>

                {(candidate.tractionCards || []).length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {candidate.tractionCards.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-[#121620]">{t.title}</span>
                          {t.metric && (
                            <span className="shrink-0 text-[11px] font-bold text-[#157A52]">
                              {t.metric}
                            </span>
                          )}
                        </div>
                        {t.description && (
                          <p className="mt-1 text-xs text-[#565C68]">{t.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2.5 text-xs text-[#565C68]">
                    No shipped traction cards attached yet — ask for a live product, repository, or
                    customer pipeline walkthrough on your intro call.
                  </p>
                )}
              </div>
            </>
          )}

          {/* ── LENS 3: DEAL TERMS ──────────────────────────────────────────── */}
          {lens === "terms" && (
            <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#8E6B32]" />
                <h3 className="text-sm font-bold text-[#121620]">
                  Side-by-Side Commercial Term Comparison
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#565C68]">
                Verify structural partnership terms early to avoid 90-day co-founder friction.
              </p>

              <div className="mt-4 overflow-hidden rounded-xl border border-[#E9E3D8]">
                <div className="grid grid-cols-12 border-b border-[#E9E3D8] bg-[#FAF8F3] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[#565C68]">
                  <div className="col-span-4">Term</div>
                  <div className="col-span-3">You</div>
                  <div className="col-span-3">{candidate.fullName.split(" ")[0]}</div>
                  <div className="col-span-2 text-right">Status</div>
                </div>
                <div className="divide-y divide-[#EFEAE0]">
                  {analysis.termComparisons.map((row) => (
                    <div
                      key={row.label}
                      className="grid grid-cols-12 items-center gap-2 px-3.5 py-3 text-xs"
                    >
                      <div className="col-span-4 font-semibold text-[#121620]">{row.label}</div>
                      <div className="col-span-3 text-[#4B5565]">{row.yours}</div>
                      <div className="col-span-3 text-[#121620] font-medium">{row.theirs}</div>
                      <div className="col-span-2 flex justify-end">
                        <TermStatusBadge status={row.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] p-3.5 text-xs leading-relaxed text-[#565C68]">
                <strong className="text-[#121620]">Standard Governance Guidance:</strong> Lock a
                4-year vesting schedule with a 1-year cliff and written IP assignment before
                external fundraising — regardless of equal or dynamic split.
              </div>
            </div>
          )}

          {/* ── LENS 4: RISKS & DILIGENCE ───────────────────────────────────── */}
          {lens === "risks" && (
            <>
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#B83E2D]" />
                  <h3 className="text-sm font-bold text-[#121620]">
                    Pre-Commitment Friction &amp; Risk Flags
                  </h3>
                </div>
                {analysis.risks.length === 0 ? (
                  <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[#C2E7D5] bg-[#E3F4EC] p-3.5 text-xs font-semibold text-[#157A52]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    No structural red flags detected across role, commitment, equity, or stage.
                  </div>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {analysis.risks.map((risk) => {
                      const tone =
                        risk.severity === "high"
                          ? "border-[#F7CEC7] bg-[#FDF5F4] text-[#9B2C1F]"
                          : risk.severity === "medium"
                            ? "border-[#F5DFC0] bg-[#FFFBF4] text-[#9A6010]"
                            : "border-[#E9E3D8] bg-[#FAF8F3] text-[#4B5565]";
                      const badge =
                        risk.severity === "high"
                          ? "bg-[#B83E2D] text-white"
                          : risk.severity === "medium"
                            ? "bg-[#B57618] text-white"
                            : "bg-[#64748B] text-white";
                      return (
                        <div
                          key={risk.title}
                          className={`rounded-xl border p-3.5 ${tone}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-bold">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              {risk.title}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${badge}`}
                            >
                              {risk.severity}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed opacity-90">{risk.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Structured Diligence Questions */}
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-[#8E6B32]" />
                  <h3 className="text-sm font-bold text-[#121620]">
                    Due-Diligence Questions for Your First Call
                  </h3>
                </div>
                <ol className="mt-3 space-y-2.5">
                  {analysis.diligencePrompts.map((prompt, idx) => (
                    <li
                      key={prompt}
                      className="flex items-start gap-2.5 rounded-xl border border-[#EFEAE0] bg-[#FAF8F3] p-3 text-xs leading-relaxed text-[#1F2937]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#8E6B32] text-[10.5px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span>{prompt}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Recommended 7-Day Trial Sprint */}
              <div className="rounded-2xl border border-[#D9C7A7] bg-gradient-to-br from-white to-[#F9F4EA] p-4 sm:p-5">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-[#8E6B32]" />
                  <h3 className="text-sm font-bold text-[#121620]">
                    Recommended 7-Day Trial Sprint
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#374151]">
                  {analysis.suggestedSprint}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Executive Action Footer */}
        <div className="border-t border-[#E9E3D8] bg-white px-5 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] text-[#6B7280]">
              Structured diligence from disclosed dossiers — validate chemistry in a 7-day sprint.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {candidate.isSample ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-[#181A1F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2E37]"
                >
                  Close Brief
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onSendPitch(candidate, analysis.suggestedSprint)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9C7A7] bg-[#FAF8F3] px-3.5 py-2 text-xs font-bold text-[#7B5B27] hover:bg-[#F3ECE0]"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Propose 7-Day Sprint
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendPitch(candidate)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#8E6B32] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#7B5B27]"
                  >
                    Send Structured Pitch
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
