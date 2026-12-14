"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Eye,
  EyeOff,
  Minus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import { ROLE_LABELS, ROLES, type AppRole } from "@/lib/roles";
import type { FounderCapabilities } from "@/lib/founderRbac";
import type {
  FounderRepairReportDto,
  ModerationResponseDto,
  ModerationRowDto,
} from "./types";

interface Props {
  capabilities: FounderCapabilities;
  currentUserId: string;
}

export function FounderTrustConsole({ capabilities, currentUserId }: Props) {
  const [data, setData] = useState<ModerationResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [repairing, setRepairing] = useState(false);
  const [repairReport, setRepairReport] = useState<FounderRepairReportDto | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showPolicy, setShowPolicy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/founders/moderation");
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Unable to load moderation queue");
      setData(json);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const runAction = async (
    row: ModerationRowDto,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setBusyId(row.userId);
    try {
      const res = await fetch("/api/founders/moderation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: row.userId, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Action failed");
      notify(successMsg);
      await load();
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Permission denied");
    } finally {
      setBusyId(null);
    }
  };

  const runDataRepair = async () => {
    setRepairing(true);
    try {
      const res = await fetch("/api/founders/moderation", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Data repair failed");
      setRepairReport(json.report);
      notify(
        `Synced ${json.report.totalUsers} S.A.N.K.A.L.P. members (${json.report.createdCount} created, ${json.report.repairedCount} repaired, ${json.report.proofCardsAttached} proof blocks attached).`
      );
      await load();
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Unable to run data repair");
    } finally {
      setRepairing(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E9E3D8] bg-white p-8 text-center text-sm text-[#565C68]">
        Loading Trust &amp; RBAC governance queue...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const rows = (data?.founders ?? []).filter((r) => {
    if (!query.trim()) return true;
    const hay = `${r.fullName} ${r.handle} ${r.email} ${r.primaryVertical} ${r.role}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });

  return (
    <div className="space-y-4">
      {toast && (
        <div className="rounded-xl border border-[#D9C7A7] bg-[#FBF7EE] px-4 py-2.5 text-sm font-medium text-[#7B5B27]">
          {toast}
        </div>
      )}

      {/* Active Role Privilege Banner */}
      <div className="rounded-2xl border border-[#D9C7A7] bg-[#FBF7EE] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8E6B32]">
              <ShieldCheck className="h-4 w-4" />
              Active Governance Scope · {capabilities.roleLabel}
            </div>
            <p className="mt-1 text-sm text-[#565C68]">
              Least-privilege controls enforced server-side on every action.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-[#E3F4EC] px-3 py-1 text-[#157A52]">
              ✓ Verify Proof Badges
            </span>
            <span
              className={`rounded-full px-3 py-1 ${
                capabilities.canModerateListings
                  ? "bg-[#E3F4EC] text-[#157A52]"
                  : "bg-[#F3EFE6] text-[#868C98]"
              }`}
            >
              {capabilities.canModerateListings ? "✓" : "✕"} Delist / Restore Dossiers
            </span>
            <span
              className={`rounded-full px-3 py-1 ${
                capabilities.canManageRoles
                  ? "bg-[#E3F4EC] text-[#157A52]"
                  : "bg-[#F3EFE6] text-[#868C98]"
              }`}
            >
              {capabilities.canManageRoles ? "✓" : "✕"} Assign Platform Roles
            </span>
          </div>
        </div>
      </div>

      {/* Collapsible Executive RBAC Policy Matrix (Admin/Moderator/Associate Only) */}
      <div className="overflow-hidden rounded-2xl border border-[#E9E3D8] bg-white">
        <button
          type="button"
          onClick={() => setShowPolicy((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[#FAF8F3]"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-[#181A1F]">Role policy reference</span>
            <span className="rounded-full bg-[#F4F1EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#565C68]">
              5 tiers
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8E6B32]">
            {showPolicy ? "Hide matrix" : "View policy matrix"}
            {showPolicy ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {showPolicy && (
          <div className="overflow-x-auto border-t border-[#E9E3D8]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E9E3D8] bg-[#FAF8F3] text-[11px] font-semibold uppercase tracking-wider text-[#565C68]">
                <tr>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-4 py-3 text-center">Pitches</th>
                  <th className="px-4 py-3 text-center">Stealth</th>
                  <th className="px-4 py-3 text-center">Verify Proof</th>
                  <th className="px-4 py-3 text-center">Delist</th>
                  <th className="px-4 py-3 text-center">Assign Roles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E3D8]">
                {[
                  { id: "user", label: "User", pitches: "3", stealth: "1", verify: false, delist: false, roles: false },
                  { id: "sankalp_member", label: "SANKALP Member", pitches: "10", stealth: "3", verify: false, delist: false, roles: false },
                  { id: "sankalp_associate", label: "SANKALP Associate", pitches: "Unlimited", stealth: "Unlimited", verify: true, delist: false, roles: false },
                  { id: "platform_moderator", label: "Platform Moderator", pitches: "Unlimited", stealth: "Unlimited", verify: true, delist: true, roles: false },
                  { id: "master_admin", label: "Master Admin", pitches: "Unlimited", stealth: "Unlimited", verify: true, delist: true, roles: true },
                ].map((tier) => {
                  const isMine = capabilities.role === tier.id;
                  const BoolIcon = ({ ok }: { ok: boolean }) =>
                    ok ? (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#E3F4EC] text-[#157A52]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                    ) : (
                      <span className="inline-flex h-5 w-5 items-center justify-center text-[#C4C8D0]">
                        <Minus className="h-3.5 w-3.5" />
                      </span>
                    );
                  return (
                    <tr
                      key={tier.id}
                      className={isMine ? "bg-[#FBF7EE]" : "hover:bg-[#FAF8F3]/70"}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#181A1F]">{tier.label}</span>
                          {isMine && (
                            <span className="rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[10px] font-bold text-[#7B5B27] ring-1 ring-[#D9C7A7]">
                              Current
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="rounded-md bg-[#F4F1EB] px-2 py-0.5 font-semibold text-[#3E4450] tabular-nums">
                          {tier.pitches}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="rounded-md bg-[#F4F1EB] px-2 py-0.5 font-semibold text-[#3E4450] tabular-nums">
                          {tier.stealth}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <BoolIcon ok={tier.verify} />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <BoolIcon ok={tier.delist} />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <BoolIcon ok={tier.roles} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      {data?.summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: "Synced Dossiers",
              value: data.summary.totalUsers
                ? `${data.summary.totalFounders} / ${data.summary.totalUsers}`
                : data.summary.totalFounders,
            },
            { label: "Verified Founders", value: data.summary.verifiedFounders },
            { label: "Delisted", value: data.summary.delistedFounders },
            { label: "Total Pitches", value: data.summary.totalPitches },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#E9E3D8] bg-white p-4"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#868C98]">
                {stat.label}
              </div>
              <div className="mt-1 text-2xl font-bold text-[#181A1F] tabular-nums">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Member Directory Backfill & Data Repair Utility */}
      <div className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4ECE0] text-[#8E6B32]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#181A1F]">
                S.A.N.K.A.L.P. Directory Sync &amp; Data Repair
              </h3>
              <p className="mt-0.5 text-xs text-[#565C68]">
                Backfills missing member dossiers, attaches verified Projects &amp; Proposals,
                normalizes handles, and strips noisy placeholder proof cards without overwriting custom edits.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={repairing}
            onClick={runDataRepair}
            className="inline-flex items-center gap-2 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7B5B27] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${repairing ? "animate-spin" : ""}`} />
            {repairing ? "Repairing member data..." : "Sync & Repair All Data"}
          </button>
        </div>

        {repairReport && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#F0EBE1] pt-3 text-xs">
            <span className="rounded-full bg-[#E3F4EC] px-2.5 py-1 font-semibold text-[#157A52]">
              Created: {repairReport.createdCount}
            </span>
            <span className="rounded-full bg-[#F4ECE0] px-2.5 py-1 font-semibold text-[#7B5B27]">
              Repaired: {repairReport.repairedCount}
            </span>
            <span className="rounded-full border border-[#E9E3D8] bg-[#FAF8F3] px-2.5 py-1 font-medium text-[#3E4450]">
              Proof cards attached: {repairReport.proofCardsAttached}
            </span>
            <span className="rounded-full border border-[#E9E3D8] bg-[#FAF8F3] px-2.5 py-1 font-medium text-[#3E4450]">
              Healthy skipped: {repairReport.skippedAlreadyHealthy}
            </span>
          </div>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#868C98]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search founders by name, @handle, email, vertical, or role..."
          className="w-full rounded-xl border border-[#E9E3D8] bg-white py-2.5 pl-10 pr-4 text-sm text-[#181A1F] placeholder-[#868C98] focus:border-[#8E6B32] focus:outline-none"
        />
      </div>

      {/* Organized RBAC Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E9E3D8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E9E3D8] bg-[#FAF8F3] text-xs font-semibold uppercase tracking-wider text-[#565C68]">
              <tr>
                <th className="px-4 py-3">Founder</th>
                <th className="px-4 py-3">Vertical &amp; Proof</th>
                <th className="px-4 py-3">Platform Role</th>
                <th className="px-4 py-3 text-right">Governance Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9E3D8]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[#565C68]">
                    No founder dossiers found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isBusy = busyId === row.userId;
                  return (
                    <tr key={row.profileId} className="hover:bg-[#FAF8F3]/60">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/founders/${row.handle}`}
                            target="_blank"
                            className="font-semibold text-[#181A1F] hover:text-[#8E6B32]"
                          >
                            {row.fullName}
                          </Link>
                          {!row.isListed && (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10.5px] font-semibold text-red-700">
                              Delisted
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#565C68]">
                          @{row.handle} · {row.email}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#181A1F]">{row.primaryVertical}</div>
                        <div className="text-xs text-[#565C68]">
                          {row.archetype} · {row.tractionCount} proof card(s)
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {capabilities.canManageRoles ? (
                          <div className="inline-flex items-center gap-1.5">
                            <UserCog className="h-3.5 w-3.5 text-[#8E6B32]" />
                            <select
                              disabled={isBusy || row.userId === currentUserId}
                              value={row.role}
                              onChange={(e) =>
                                runAction(
                                  row,
                                  { action: "role", role: e.target.value as AppRole },
                                  `Updated ${row.fullName}'s role to ${ROLE_LABELS[e.target.value as AppRole]}`
                                )
                              }
                              className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-2.5 py-1 text-xs font-semibold text-[#181A1F] focus:border-[#8E6B32] focus:outline-none disabled:opacity-60"
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <span className="rounded-full bg-[#F4F1EB] px-2.5 py-1 text-xs font-semibold text-[#3E4450]">
                            {ROLE_LABELS[row.role] || row.role}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runAction(
                                row,
                                {
                                  action: "verify",
                                  sankalpVerified: !row.verifiedSources.sankalpVerified,
                                },
                                row.verifiedSources.sankalpVerified
                                  ? `Removed SANKALP badge from ${row.fullName}`
                                  : `Verified ${row.fullName}'s founder dossier`
                              )
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                              row.verifiedSources.sankalpVerified
                                ? "bg-[#E3F4EC] text-[#157A52] hover:bg-[#d2ecdf]"
                                : "border border-[#D9C7A7] bg-white text-[#8E6B32] hover:bg-[#FBF7EE]"
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {row.verifiedSources.sankalpVerified ? "Verified" : "Verify"}
                          </button>

                          {capabilities.canModerateListings && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                runAction(
                                  row,
                                  { action: "visibility", isListed: !row.isListed },
                                  row.isListed
                                    ? `Delisted ${row.fullName} from discovery`
                                    : `Restored ${row.fullName} to discovery`
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#E9E3D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#565C68] hover:border-[#8E6B32] hover:text-[#181A1F]"
                            >
                              {row.isListed ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  Delist
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  Restore
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
