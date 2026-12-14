"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  GraduationCap,
  History,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  PORTFOLIO_VISIBILITIES,
  RESOURCE_TYPES,
  WORKSPACE_ROLE_LABELS,
  WORKSPACE_ROLES,
  type CardType,
  type PermissionKey,
  type PortfolioVisibility,
  type ResourceType,
  type WorkspaceRole,
  type WorkspaceType,
} from "@/lib/workspaceRbac";

type HubTab = "profile" | "cards" | "portfolio" | "workspaces";

interface ProfilePayload {
  displayName: string;
  headline: string;
  bio: string;
  location: string;
  avatarUrl: string;
  skills: string[];
  links: { github: string; linkedin: string; website: string; twitter: string };
  contactPrivate: { directEmail: string; phone: string };
}

interface WorkspaceSummary {
  workspaceType: WorkspaceType;
  workspaceId: string;
  name: string;
  slug: string;
  subtitle: string;
  role: WorkspaceRole;
  extraPermissions: PermissionKey[];
  effectivePermissions: PermissionKey[];
  assignments: Array<{
    id: string;
    resourceType: string;
    resourceId: string;
    resourceLabel: string;
    accessLevel: string;
    expiresAt: string | null;
  }>;
}

interface MemberRow {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  extraPermissions: PermissionKey[];
  status: string;
  expiresAt: string | null;
}

interface AssignmentRow {
  id: string;
  userId: string;
  userName: string;
  resourceType: string;
  resourceId: string;
  resourceLabel: string;
  accessLevel: string;
  status: string;
  expiresAt: string | null;
}

interface AuditRow {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: string;
  reason: string;
  actorName: string;
  targetName: string | null;
  createdAt: string;
}

const ADDITIVE_PERMISSIONS: Array<{ key: PermissionKey; label: string; note: string }> = [
  {
    key: "finance:manage_subscription",
    label: "Billing & Subscription",
    note: "Accountant/billing add-on without granting Admin",
  },
  {
    key: "finance:view_metrics",
    label: "View Financial Metrics",
    note: "Separate from Hiring & Member roles",
  },
  {
    key: "bi:export",
    label: "Export BI Data",
    note: "Split from reading BI dashboards",
  },
  {
    key: "bi:manage_sources",
    label: "Manage BI Source Credentials",
    note: "Restricted credential permission",
  },
];

const VISIBILITY_META: Record<
  PortfolioVisibility,
  { label: string; desc: string; badge: string }
> = {
  private: {
    label: "Private Draft",
    desc: "Only you can view your draft. Default for every account.",
    badge: "Default",
  },
  unlisted: {
    label: "Unlisted Link",
    desc: "Shareable via direct URL, blocked from search engines (noindex).",
    badge: "Direct Link",
  },
  public: {
    label: "Public",
    desc: "Publicly discoverable and search-indexable showcase.",
    badge: "Indexable",
  },
  restricted: {
    label: "Restricted",
    desc: "Visible only to explicitly allowed viewers or workspace members.",
    badge: "Scoped",
  },
};

const CARD_META: Record<
  CardType,
  { title: string; audience: string; icon: typeof Briefcase; discoveryLabel: string }
> = {
  builder: {
    title: "Builder / Professional",
    audience: "Students, developers, designers, freelancers",
    icon: Layers,
    discoveryLabel: "Show in builder directory",
  },
  founder: {
    title: "Founder",
    audience: "People seeking co-founders (never grants venture admin)",
    icon: Compass,
    discoveryLabel: "Opt into Founder Network discovery",
  },
  candidate: {
    title: "Candidate",
    audience: "People seeking roles (resume & salary stay private)",
    icon: Briefcase,
    discoveryLabel: "Opt into Candidate discovery",
  },
  mentor: {
    title: "Mentor",
    audience: "People offering cohort or 1:1 guidance",
    icon: GraduationCap,
    discoveryLabel: "Show mentoring availability",
  },
};

export function IdentityHubClient() {
  const [tab, setTab] = useState<HubTab>("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Unified Identity & Cards State
  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [skillsText, setSkillsText] = useState("");
  const [cards, setCards] = useState<Record<CardType, any> | null>(null);
  const [portfolioInfo, setPortfolioInfo] = useState<{
    handle: string;
    visibility: PortfolioVisibility;
    isPublished: boolean;
    views: number;
  } | null>(null);
  const [projects, setProjects] = useState<Array<{ _id: string; title: string; status: string; version?: string }>>([]);

  // Scoped Workspaces State
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [selectedWs, setSelectedWs] = useState<WorkspaceSummary | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditRow[]>([]);

  // New Venture form
  const [showNewVenture, setShowNewVenture] = useState(false);
  const [ventureName, setVentureName] = useState("");
  const [ventureVertical, setVentureVertical] = useState("AI & SaaS");
  const [ventureStage, setVentureStage] = useState("Validating Problem");

  // Invite member form
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("member");
  const [inviteExtras, setInviteExtras] = useState<PermissionKey[]>([]);
  const [inviteExpires, setInviteExpires] = useState("");

  // Resource assignment form
  const [assignUserId, setAssignUserId] = useState("");
  const [assignType, setAssignType] = useState<ResourceType>("project");
  const [assignResourceId, setAssignResourceId] = useState("");
  const [assignLabel, setAssignLabel] = useState("");
  const [assignExpires, setAssignExpires] = useState("");

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadIdentity = useCallback(async () => {
    const res = await fetch("/api/identity/profile");
    if (!res.ok) return;
    const data = await res.json();
    setProfile({
      displayName: data.profile?.displayName || "",
      headline: data.profile?.headline || "",
      bio: data.profile?.bio || "",
      location: data.profile?.location || "",
      avatarUrl: data.profile?.avatarUrl || "",
      skills: data.profile?.skills || [],
      links: {
        github: data.profile?.links?.github || "",
        linkedin: data.profile?.links?.linkedin || "",
        website: data.profile?.links?.website || "",
        twitter: data.profile?.links?.twitter || "",
      },
      contactPrivate: {
        directEmail: data.profile?.contactPrivate?.directEmail || "",
        phone: data.profile?.contactPrivate?.phone || "",
      },
    });
    setSkillsText((data.profile?.skills || []).join(", "));
    setCards(data.cards || null);
    setPortfolioInfo(data.portfolio || null);
    setProjects(data.projects || []);
  }, []);

  const loadWorkspaces = useCallback(async () => {
    const res = await fetch("/api/workspaces");
    if (!res.ok) return;
    const data = await res.json();
    const list = (data.workspaces || []) as WorkspaceSummary[];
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

  const loadWorkspaceDetail = useCallback(async (ws: WorkspaceSummary) => {
    const qs = `?workspaceType=${ws.workspaceType}`;
    const [mRes, aRes, auRes] = await Promise.all([
      fetch(`/api/workspaces/${ws.workspaceId}/members${qs}`),
      fetch(`/api/workspaces/${ws.workspaceId}/assignments${qs}`),
      ws.effectivePermissions.includes("governance:read_audit")
        ? fetch(`/api/workspaces/${ws.workspaceId}/audit${qs}`)
        : Promise.resolve(null),
    ]);
    if (mRes.ok) {
      const mj = await mRes.json();
      setMembers(mj.members || []);
    } else {
      setMembers([]);
    }
    if (aRes.ok) {
      const aj = await aRes.json();
      setAssignments(aj.assignments || []);
    } else {
      setAssignments([]);
    }
    if (auRes && auRes.ok) {
      const auj = await auRes.json();
      setAuditEvents(auj.events || []);
    } else {
      setAuditEvents([]);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadIdentity(), loadWorkspaces()]).finally(() => setLoading(false));
  }, [loadIdentity, loadWorkspaces]);

  useEffect(() => {
    if (selectedWs) {
      loadWorkspaceDetail(selectedWs);
    }
  }, [selectedWs, loadWorkspaceDetail]);

  const saveSharedProfile = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch("/api/identity/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: { ...profile, skills } }),
      });
      if (!res.ok) throw new Error("Failed to save profile");
      notify("Shared profile updated once across your account.");
      await loadIdentity();
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  };

  const saveCard = async (cardType: CardType, nextCard: any) => {
    setSaving(true);
    try {
      const res = await fetch("/api/identity/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ card: { ...nextCard, cardType } }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not update card");
      notify(`${CARD_META[cardType].title} card saved.`);
      await loadIdentity();
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const updatePortfolioVisibility = async (visibility: PortfolioVisibility) => {
    setSaving(true);
    try {
      const res = await fetch("/api/identity/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfolioVisibility: visibility }),
      });
      if (!res.ok) throw new Error("Could not update portfolio visibility");
      notify(`Portfolio visibility set to ${VISIBILITY_META[visibility].label}.`);
      await loadIdentity();
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const createVenture = async () => {
    if (!ventureName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ventureName.trim(),
          primaryVertical: ventureVertical,
          stage: ventureStage,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not create venture");
      setVentureName("");
      setShowNewVenture(false);
      notify(`Created venture workspace "${json.venture.name}" (you are scoped Owner).`);
      await loadWorkspaces();
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(false);
    }
  };

  const inviteMember = async () => {
    if (!selectedWs || !inviteEmail.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${selectedWs.workspaceId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: selectedWs.workspaceType,
          email: inviteEmail.trim(),
          role: inviteRole,
          extraPermissions: inviteExtras,
          expiresAt: inviteExpires || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Invite denied");
      setInviteEmail("");
      setInviteExtras([]);
      setInviteExpires("");
      notify("Member added with scoped workspace permissions.");
      await loadWorkspaceDetail(selectedWs);
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Invite failed");
    } finally {
      setSaving(false);
    }
  };

  const revokeMember = async (targetUserId: string, name: string) => {
    if (!selectedWs) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/workspaces/${selectedWs.workspaceId}/members?workspaceType=${selectedWs.workspaceType}&targetUserId=${targetUserId}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Revocation denied");
      notify(`Immediately revoked workspace access & assignments for ${name}.`);
      await loadWorkspaceDetail(selectedWs);
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Could not revoke");
    } finally {
      setSaving(false);
    }
  };

  const createAssignment = async () => {
    if (!selectedWs || !assignUserId || !assignResourceId.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${selectedWs.workspaceId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: selectedWs.workspaceType,
          targetUserId: assignUserId,
          resourceType: assignType,
          resourceId: assignResourceId.trim(),
          resourceLabel: assignLabel.trim() || `${assignType}:${assignResourceId.trim()}`,
          accessLevel: assignType === "interview" || assignType === "cohort" ? "review" : "read",
          expiresAt: assignExpires || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not assign resource");
      setAssignResourceId("");
      setAssignLabel("");
      setAssignExpires("");
      notify("Scoped resource assignment granted.");
      await loadWorkspaceDetail(selectedWs);
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Assignment failed");
    } finally {
      setSaving(false);
    }
  };

  const revokeAssignment = async (assignmentId: string) => {
    if (!selectedWs) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/workspaces/${selectedWs.workspaceId}/assignments?workspaceType=${selectedWs.workspaceType}&assignmentId=${assignmentId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Revocation denied");
      notify("Resource assignment revoked immediately.");
      await loadWorkspaceDetail(selectedWs);
    } catch (e: unknown) {
      notify(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-[#E9E3D8] bg-[#FAF8F3] p-10 text-center text-sm text-[#565C68]">
        Loading unified identity, cards &amp; scoped workspaces...
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] rounded-none border-0 bg-[#FAF8F3] pb-16 text-[#181A1F] sm:rounded-3xl sm:border sm:border-[#E9E3D8] sm:pb-8 sm:shadow-sm">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E3D8] bg-white/95 px-4 py-4 sm:rounded-t-3xl sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold tracking-[0.07em] text-[#181A1F]">
              SANKALP
            </span>
            <span className="h-3.5 w-px bg-[#D9C7A7]" />
            <span className="font-serif text-sm italic text-[#565C68]">
              Identity, Cards &amp; Scoped Access
            </span>
          </div>
          <p className="mt-1 text-xs text-[#565C68]">
            One shared profile → optional purpose cards → voluntary personal portfolio → workspace-scoped RBAC.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/my-portfolio"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#7B5B27] hover:bg-[#FBF7EE]"
          >
            Portfolio Builder <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/founder-network"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
          >
            Founder Network →
          </Link>
        </div>
      </header>

      {/* Tabs */}
      <nav className="flex gap-1.5 overflow-x-auto border-b border-[#E9E3D8] bg-white px-4 py-2.5 sm:px-6">
        {[
          { id: "profile" as const, label: "Shared Profile", icon: UserCheck },
          { id: "cards" as const, label: "Optional Cards", icon: Layers },
          { id: "portfolio" as const, label: "Portfolio & Privacy", icon: Eye },
          { id: "workspaces" as const, label: "Workspaces & RBAC", icon: Building2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? "bg-[#F3ECE0] text-[#181A1F] ring-1 ring-[#D9C7A7]"
                  : "text-[#565C68] hover:bg-[#FAF8F3] hover:text-[#181A1F]"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-[#8E6B32]" : "text-[#868C98]"}`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="p-4 sm:p-6">
        {toast && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-[#D9C7A7] bg-[#FBF7EE] px-4 py-2.5 text-xs font-semibold text-[#7B5B27] sm:text-sm">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* ── TAB 1: SHARED PROFILE ──────────────────────────────────────── */}
        {tab === "profile" && profile && (
          <div className="mx-auto max-w-3xl space-y-5">
            <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#181A1F]">Shared Professional Identity</h2>
                  <p className="text-xs text-[#565C68]">
                    Maintain your core details once. Active cards and your portfolio select from this record without duplicating data.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#565C68]">Full Name</label>
                  <input
                    value={profile.displayName}
                    onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                    className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#565C68]">Location</label>
                  <input
                    value={profile.location}
                    onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                    placeholder="Bengaluru, India"
                    className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#565C68]">Headline</label>
                  <input
                    value={profile.headline}
                    onChange={(e) => setProfile({ ...profile, headline: e.target.value })}
                    placeholder="Full-stack builder & systems architect"
                    className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#565C68]">Summary / Bio</label>
                  <textarea
                    rows={3}
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#565C68]">
                    Skills (comma-separated)
                  </label>
                  <input
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="Next.js, TypeScript, Go, Product Strategy"
                    className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#565C68]">GitHub URL</label>
                  <input
                    value={profile.links.github}
                    onChange={(e) =>
                      setProfile({ ...profile, links: { ...profile.links, github: e.target.value } })
                    }
                    className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#565C68]">LinkedIn URL</label>
                  <input
                    value={profile.links.linkedin}
                    onChange={(e) =>
                      setProfile({ ...profile, links: { ...profile.links, linkedin: e.target.value } })
                    }
                    className="w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#EAE4D9] bg-[#FAF8F3] p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#7B5B27]">
                  <Lock className="h-3.5 w-3.5" />
                  Private Contact Details (Never exposed on published portfolios)
                </div>
                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  <input
                    value={profile.contactPrivate.directEmail}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        contactPrivate: { ...profile.contactPrivate, directEmail: e.target.value },
                      })
                    }
                    placeholder="Direct private email"
                    className="rounded-lg border border-[#E9E3D8] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    value={profile.contactPrivate.phone}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        contactPrivate: { ...profile.contactPrivate, phone: e.target.value },
                      })
                    }
                    placeholder="Private phone number"
                    className="rounded-lg border border-[#E9E3D8] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveSharedProfile}
                  className="rounded-full bg-[#8E6B32] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save shared profile"}
                </button>
              </div>
            </section>

            {/* Stored Project Evidence Referenced Once */}
            <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#181A1F]">
                <FileCheck2 className="h-4 w-4 text-[#157A52]" />
                Stored Project Evidence ({projects.length})
              </div>
              <p className="mt-1 text-xs text-[#565C68]">
                Projects are stored once in S.A.N.K.A.L.P. and referenced cleanly across your portfolio and active cards.
              </p>
              {projects.length === 0 ? (
                <p className="mt-3 text-xs text-[#868C98]">
                  No S.A.N.K.A.L.P. projects linked yet. Ship or join a project to attach verified evidence.
                </p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {projects.map((p) => (
                    <div
                      key={p._id}
                      className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3.5 py-2.5"
                    >
                      <div className="text-xs font-bold text-[#181A1F]">{p.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#565C68]">
                        {p.status} {p.version ? `· ${p.version}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ── TAB 2: OPTIONAL PURPOSE CARDS (DECOUPLED FROM RBAC) ────────── */}
        {tab === "cards" && cards && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#D9C7A7] bg-[#FBF7EE] p-4 text-xs text-[#7B5B27]">
              <strong className="font-bold">Strict Separation Principle:</strong> Cards describe who
              you are and what you want. <strong>Activating a Founder card never grants administrative,
              billing, or private workspace permissions</strong> — those are controlled strictly via
              scoped Workspace RBAC.
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {(["builder", "founder", "candidate", "mentor"] as CardType[]).map((ct) => {
                const meta = CARD_META[ct];
                const Icon = meta.icon;
                const card = cards[ct] || { isActive: false, discoverable: false };
                return (
                  <section
                    key={ct}
                    className="flex flex-col justify-between rounded-2xl border border-[#E9E3D8] bg-white p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4ECE0] text-[#8E6B32]">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-base font-bold text-[#181A1F]">{meta.title}</h3>
                            <p className="text-xs text-[#565C68]">{meta.audience}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCards({
                              ...cards,
                              [ct]: {
                                ...card,
                                isActive: !card.isActive,
                                discoverable: !card.isActive ? card.discoverable : false,
                              },
                            })
                          }
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                            card.isActive
                              ? "bg-[#E3F4EC] text-[#157A52]"
                              : "border border-[#E9E3D8] bg-[#FAF8F3] text-[#565C68]"
                          }`}
                        >
                          {card.isActive ? "Active" : "Inactive"}
                        </button>
                      </div>

                      {card.isActive && (
                        <div className="mt-4 space-y-3 border-t border-[#F0EBE1] pt-3.5 text-xs">
                          <label className="flex items-center justify-between gap-2 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2">
                            <span className="font-semibold text-[#181A1F]">{meta.discoveryLabel}</span>
                            <input
                              type="checkbox"
                              checked={Boolean(card.discoverable)}
                              onChange={(e) =>
                                setCards({
                                  ...cards,
                                  [ct]: { ...card, discoverable: e.target.checked },
                                })
                              }
                              className="h-4 w-4 accent-[#8E6B32]"
                            />
                          </label>

                          {ct === "builder" && (
                            <input
                              value={card.builderData?.availability || ""}
                              onChange={(e) =>
                                setCards({
                                  ...cards,
                                  builder: {
                                    ...card,
                                    builderData: { ...card.builderData, availability: e.target.value },
                                  },
                                })
                              }
                              placeholder="Availability (e.g. Open to freelance & open-source)"
                              className="w-full rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                            />
                          )}

                          {ct === "founder" && (
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                value={card.founderData?.ventureName || ""}
                                onChange={(e) =>
                                  setCards({
                                    ...cards,
                                    founder: {
                                      ...card,
                                      founderData: { ...card.founderData, ventureName: e.target.value },
                                    },
                                  })
                                }
                                placeholder="Venture name (optional)"
                                className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                              />
                              <input
                                value={card.founderData?.equityRange || ""}
                                onChange={(e) =>
                                  setCards({
                                    ...cards,
                                    founder: {
                                      ...card,
                                      founderData: { ...card.founderData, equityRange: e.target.value },
                                    },
                                  })
                                }
                                placeholder="Equity preference (e.g. Equal 50/50)"
                                className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                              />
                            </div>
                          )}

                          {ct === "candidate" && (
                            <div className="space-y-2">
                              <input
                                value={(card.candidateData?.desiredRoles || []).join(", ")}
                                onChange={(e) =>
                                  setCards({
                                    ...cards,
                                    candidate: {
                                      ...card,
                                      candidateData: {
                                        ...card.candidateData,
                                        desiredRoles: e.target.value
                                          .split(",")
                                          .map((s) => s.trim())
                                          .filter(Boolean),
                                      },
                                    },
                                  })
                                }
                                placeholder="Desired roles (comma-separated)"
                                className="w-full rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                              />
                              <div className="rounded-xl border border-[#EAE4D9] bg-[#FBF7EE] p-2.5 space-y-2">
                                <div className="flex items-center gap-1 text-[11px] font-bold text-[#7B5B27]">
                                  <Lock className="h-3 w-3" /> Private Resume &amp; Compensation (Never published on portfolio)
                                </div>
                                <input
                                  value={card.candidateData?.privateResumeUrl || ""}
                                  onChange={(e) =>
                                    setCards({
                                      ...cards,
                                      candidate: {
                                        ...card,
                                        candidateData: {
                                          ...card.candidateData,
                                          privateResumeUrl: e.target.value,
                                        },
                                      },
                                    })
                                  }
                                  placeholder="Private resume URL (shared only when applying)"
                                  className="w-full rounded-lg border border-[#E9E3D8] bg-white px-2.5 py-1.5"
                                />
                                <input
                                  value={card.candidateData?.salaryExpectation || ""}
                                  onChange={(e) =>
                                    setCards({
                                      ...cards,
                                      candidate: {
                                        ...card,
                                        candidateData: {
                                          ...card.candidateData,
                                          salaryExpectation: e.target.value,
                                        },
                                      },
                                    })
                                  }
                                  placeholder="Private salary expectations"
                                  className="w-full rounded-lg border border-[#E9E3D8] bg-white px-2.5 py-1.5"
                                />
                              </div>
                            </div>
                          )}

                          {ct === "mentor" && (
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                value={(card.mentorData?.expertiseAreas || []).join(", ")}
                                onChange={(e) =>
                                  setCards({
                                    ...cards,
                                    mentor: {
                                      ...card,
                                      mentorData: {
                                        ...card.mentorData,
                                        expertiseAreas: e.target.value
                                          .split(",")
                                          .map((s) => s.trim())
                                          .filter(Boolean),
                                      },
                                    },
                                  })
                                }
                                placeholder="Expertise (e.g. FinTech, System Design)"
                                className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                              />
                              <input
                                value={card.mentorData?.mentoringAvailability || ""}
                                onChange={(e) =>
                                  setCards({
                                    ...cards,
                                    mentor: {
                                      ...card,
                                      mentorData: {
                                        ...card.mentorData,
                                        mentoringAvailability: e.target.value,
                                      },
                                    },
                                  })
                                }
                                placeholder="Availability (e.g. 2 hrs/week)"
                                className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex justify-end border-t border-[#F0EBE1] pt-3">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => saveCard(ct, card)}
                        className="rounded-full bg-[#8E6B32] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                      >
                        Save {meta.title.split(" ")[0]} card
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 3: PORTFOLIO & EXPLICIT PRIVACY CONTROLS ───────────────── */}
        {tab === "portfolio" && portfolioInfo && (
          <div className="mx-auto max-w-3xl space-y-5">
            <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[#181A1F]">Personal Portfolio Visibility</h2>
                  <p className="text-xs text-[#565C68]">
                    Every account gets a private portfolio draft at{" "}
                    <code className="rounded bg-[#F4F1EB] px-1.5 py-0.5 font-semibold text-[#181A1F]">
                      /portfolio/{portfolioInfo.handle || "your-handle"}
                    </code>
                    . Publishing is always voluntary.
                  </p>
                </div>
                <Link
                  href="/my-portfolio"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                >
                  Open Theme &amp; Section Editor <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {PORTFOLIO_VISIBILITIES.map((vis) => {
                  const meta = VISIBILITY_META[vis];
                  const active = portfolioInfo.visibility === vis;
                  return (
                    <button
                      key={vis}
                      type="button"
                      disabled={saving}
                      onClick={() => updatePortfolioVisibility(vis)}
                      className={`rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? "border-[#8E6B32] bg-[#FBF7EE] ring-1 ring-[#D9C7A7]"
                          : "border-[#E9E3D8] bg-[#FAF8F3] hover:border-[#D9C7A7]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-[#181A1F]">
                          {vis === "private" ? (
                            <EyeOff className="h-4 w-4 text-[#8E6B32]" />
                          ) : (
                            <Eye className="h-4 w-4 text-[#157A52]" />
                          )}
                          {meta.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            active
                              ? "bg-[#8E6B32] text-white"
                              : "bg-white text-[#565C68] ring-1 ring-[#E9E3D8]"
                          }`}
                        >
                          {active ? "Active" : meta.badge}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#565C68]">{meta.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-[#C2E7D5] bg-[#E3F4EC]/60 p-4 text-xs text-[#157A52]">
                <div className="flex items-center gap-1.5 font-bold">
                  <Shield className="h-4 w-4" />
                  Privacy Firewall Enforced Server-Side
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#1e5c42]">
                  <li>Publishing your portfolio never exposes your private resume, salary expectations, or contact details.</li>
                  <li>Submitted job applications, interview feedback, and workspace financial/BI metrics stay strictly isolated.</li>
                  <li>Organization pages remain separate and governed exclusively by organization permissions.</li>
                </ul>
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 4: SCOPED WORKSPACES, RBAC, ASSIGNMENTS & AUDIT ────────── */}
        {tab === "workspaces" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#181A1F]">Scoped Workspaces (Orgs &amp; Ventures)</h2>
                <p className="text-xs text-[#565C68]">
                  Roles are scoped inside each workspace. Access requires Active Membership + Permission + Workspace Match + Resource Assignment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewVenture((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
              >
                <Plus className="h-3.5 w-3.5" /> New Venture Workspace
              </button>
            </div>

            {showNewVenture && (
              <div className="grid gap-3 rounded-2xl border border-[#D9C7A7] bg-white p-4 sm:grid-cols-4">
                <input
                  value={ventureName}
                  onChange={(e) => setVentureName(e.target.value)}
                  placeholder="Venture name *"
                  className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  value={ventureVertical}
                  onChange={(e) => setVentureVertical(e.target.value)}
                  placeholder="Vertical (e.g. FinTech)"
                  className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={createVenture}
                  className="rounded-xl bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                >
                  Create Venture
                </button>
              </div>
            )}

            {workspaces.length === 0 ? (
              <div className="rounded-2xl border border-[#E9E3D8] bg-white p-8 text-center">
                <Building2 className="mx-auto h-8 w-8 text-[#8E6B32]" />
                <p className="mt-2 text-sm font-bold text-[#181A1F]">No workspace memberships yet</p>
                <p className="mt-1 text-xs text-[#565C68]">
                  Create a Venture workspace above or join an Organization to manage scoped roles, assignments, and audit trails.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
                {/* Workspace Switcher */}
                <aside className="space-y-2">
                  {workspaces.map((ws) => {
                    const active =
                      selectedWs?.workspaceId === ws.workspaceId &&
                      selectedWs?.workspaceType === ws.workspaceType;
                    return (
                      <button
                        key={`${ws.workspaceType}-${ws.workspaceId}`}
                        type="button"
                        onClick={() => setSelectedWs(ws)}
                        className={`w-full rounded-2xl border p-3.5 text-left transition-colors ${
                          active
                            ? "border-[#8E6B32] bg-white ring-1 ring-[#D9C7A7]"
                            : "border-[#E9E3D8] bg-white/70 hover:bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-[#181A1F]">{ws.name}</span>
                          <span className="shrink-0 rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[10px] font-bold uppercase text-[#7B5B27]">
                            {ws.workspaceType}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-[#565C68]">
                          <span>{WORKSPACE_ROLE_LABELS[ws.role]}</span>
                          <span>{ws.effectivePermissions.length} perms</span>
                        </div>
                      </button>
                    );
                  })}
                </aside>

                {/* Active Workspace Detail */}
                {selectedWs && (
                  <div className="space-y-4">
                    {/* Scoped Permissions Overview */}
                    <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-[#181A1F]">{selectedWs.name}</h3>
                          <p className="text-xs text-[#565C68]">
                            Your scoped role:{" "}
                            <strong className="text-[#8E6B32]">
                              {WORKSPACE_ROLE_LABELS[selectedWs.role]}
                            </strong>{" "}
                            · {selectedWs.subtitle}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F4EC] px-3 py-1 text-xs font-semibold text-[#157A52]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Live DB-Verified
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {selectedWs.effectivePermissions.slice(0, 12).map((p) => (
                          <span
                            key={p}
                            className="rounded-md border border-[#E9E3D8] bg-[#FAF8F3] px-2 py-0.5 text-[11px] font-medium text-[#3E4450]"
                          >
                            {p}
                          </span>
                        ))}
                        {selectedWs.effectivePermissions.length > 12 && (
                          <span className="rounded-md bg-[#F4ECE0] px-2 py-0.5 text-[11px] font-semibold text-[#7B5B27]">
                            +{selectedWs.effectivePermissions.length - 12} more
                          </span>
                        )}
                      </div>
                    </section>

                    {/* Members & Additive Permissions (Invite / Immediate Revoke) */}
                    {selectedWs.effectivePermissions.includes("members:read") && (
                      <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#181A1F]">
                          <Users className="h-4 w-4 text-[#8E6B32]" />
                          Workspace Members ({members.length})
                        </div>

                        {selectedWs.effectivePermissions.includes("members:invite") && (
                          <div className="mt-3 space-y-2.5 rounded-xl border border-[#EAE4D9] bg-[#FAF8F3] p-3.5">
                            <div className="grid gap-2 sm:grid-cols-3">
                              <input
                                value={inviteEmail}
                                onChange={(e) => setInviteEmail(e.target.value)}
                                placeholder="Member email *"
                                className="rounded-lg border border-[#E9E3D8] bg-white px-3 py-1.5 text-xs"
                              />
                              <select
                                value={inviteRole}
                                onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                                className="rounded-lg border border-[#E9E3D8] bg-white px-3 py-1.5 text-xs"
                              >
                                {WORKSPACE_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {WORKSPACE_ROLE_LABELS[r]}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="date"
                                value={inviteExpires}
                                onChange={(e) => setInviteExpires(e.target.value)}
                                title="Optional expiration date (for Guests / Cohort Mentors)"
                                className="rounded-lg border border-[#E9E3D8] bg-white px-3 py-1.5 text-xs"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold text-[#565C68]">
                                Optional add-ons:
                              </span>
                              {ADDITIVE_PERMISSIONS.map((ap) => {
                                const on = inviteExtras.includes(ap.key);
                                return (
                                  <button
                                    key={ap.key}
                                    type="button"
                                    title={ap.note}
                                    onClick={() =>
                                      setInviteExtras(
                                        on
                                          ? inviteExtras.filter((x) => x !== ap.key)
                                          : [...inviteExtras, ap.key]
                                      )
                                    }
                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                      on
                                        ? "bg-[#8E6B32] text-white"
                                        : "border border-[#D9C7A7] bg-white text-[#7B5B27]"
                                    }`}
                                  >
                                    {on ? "✓ " : "+ "}
                                    {ap.label}
                                  </button>
                                );
                              })}
                              <button
                                type="button"
                                disabled={saving}
                                onClick={inviteMember}
                                className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#8E6B32] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                              >
                                <UserPlus className="h-3.5 w-3.5" /> Add Member
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="mt-3 divide-y divide-[#F0EBE1]">
                          {members.map((m) => (
                            <div
                              key={m.membershipId}
                              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                            >
                              <div>
                                <div className="font-semibold text-[#181A1F]">
                                  {m.name}{" "}
                                  <span className="font-normal text-[#868C98]">({m.email})</span>
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[10.5px] font-semibold text-[#7B5B27]">
                                    {WORKSPACE_ROLE_LABELS[m.role]}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                                      m.status === "active"
                                        ? "bg-[#E3F4EC] text-[#157A52]"
                                        : "bg-red-100 text-red-700"
                                    }`}
                                  >
                                    {m.status}
                                  </span>
                                  {m.extraPermissions.map((ep) => (
                                    <span
                                      key={ep}
                                      className="rounded-md bg-[#EAEFFF] px-1.5 py-0.5 text-[10px] font-semibold text-[#2D55D6]"
                                    >
                                      +{ep}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              {m.status === "active" &&
                                selectedWs.effectivePermissions.includes("members:remove") &&
                                m.role !== "owner" && (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => revokeMember(m.userId, m.name)}
                                    className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                                  >
                                    <ShieldAlert className="h-3 w-3" /> Revoke Now
                                  </button>
                                )}
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Resource Assignments (Projects, Campaigns, Interviews, Cohorts, Dashboards) */}
                    {selectedWs.effectivePermissions.includes("members:read") && (
                      <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#181A1F]">
                          <KeyRound className="h-4 w-4 text-[#8E6B32]" />
                          Resource Assignments ({assignments.filter((a) => a.status === "active").length})
                        </div>
                        <p className="mt-0.5 text-xs text-[#565C68]">
                          Restrict interviewers to assigned candidates, mentors to assigned cohorts, and guests to shared items until expiry.
                        </p>

                        {selectedWs.effectivePermissions.includes("members:assign_role") && (
                          <div className="mt-3 grid gap-2 rounded-xl border border-[#EAE4D9] bg-[#FAF8F3] p-3 sm:grid-cols-5">
                            <select
                              value={assignUserId}
                              onChange={(e) => setAssignUserId(e.target.value)}
                              className="rounded-lg border border-[#E9E3D8] bg-white px-2.5 py-1.5 text-xs"
                            >
                              <option value="">Select member...</option>
                              {members
                                .filter((m) => m.status === "active")
                                .map((m) => (
                                  <option key={m.userId} value={m.userId}>
                                    {m.name} ({WORKSPACE_ROLE_LABELS[m.role]})
                                  </option>
                                ))}
                            </select>
                            <select
                              value={assignType}
                              onChange={(e) => setAssignType(e.target.value as ResourceType)}
                              className="rounded-lg border border-[#E9E3D8] bg-white px-2.5 py-1.5 text-xs"
                            >
                              {RESOURCE_TYPES.map((rt) => (
                                <option key={rt} value={rt}>
                                  {rt}
                                </option>
                              ))}
                            </select>
                            <input
                              value={assignResourceId}
                              onChange={(e) => setAssignResourceId(e.target.value)}
                              placeholder="Resource ID *"
                              className="rounded-lg border border-[#E9E3D8] bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              value={assignLabel}
                              onChange={(e) => setAssignLabel(e.target.value)}
                              placeholder="Label (e.g. Cohort S3)"
                              className="rounded-lg border border-[#E9E3D8] bg-white px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              disabled={saving}
                              onClick={createAssignment}
                              className="rounded-lg bg-[#8E6B32] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                            >
                              Assign
                            </button>
                          </div>
                        )}

                        {assignments.length > 0 && (
                          <div className="mt-3 space-y-1.5">
                            {assignments.map((a) => (
                              <div
                                key={a.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-xs"
                              >
                                <div>
                                  <span className="font-semibold text-[#181A1F]">{a.userName}</span>{" "}
                                  <span className="text-[#868C98]">→</span>{" "}
                                  <span className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#7B5B27] ring-1 ring-[#E9E3D8]">
                                    {a.resourceType}
                                  </span>{" "}
                                  <span className="font-medium text-[#3E4450]">
                                    {a.resourceLabel || a.resourceId}
                                  </span>
                                  {a.status !== "active" && (
                                    <span className="ml-2 text-red-600">(revoked)</span>
                                  )}
                                </div>
                                {a.status === "active" &&
                                  selectedWs.effectivePermissions.includes("members:assign_role") && (
                                    <button
                                      type="button"
                                      onClick={() => revokeAssignment(a.id)}
                                      className="text-[#868C98] hover:text-red-600"
                                      title="Revoke assignment"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {/* Governance Audit Trail */}
                    {selectedWs.effectivePermissions.includes("governance:read_audit") && (
                      <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#181A1F]">
                          <History className="h-4 w-4 text-[#8E6B32]" />
                          Workspace Audit Trail ({auditEvents.length})
                        </div>
                        {auditEvents.length === 0 ? (
                          <p className="mt-2 text-xs text-[#868C98]">No audit events recorded yet.</p>
                        ) : (
                          <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
                            {auditEvents.map((ev) => (
                              <div
                                key={ev.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F0EBE1] bg-[#FAF8F3] px-3 py-2 text-[11.5px]"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                      ev.outcome === "allowed"
                                        ? "bg-[#E3F4EC] text-[#157A52]"
                                        : "bg-red-100 text-red-700"
                                    }`}
                                  >
                                    {ev.outcome}
                                  </span>
                                  <strong className="text-[#181A1F]">{ev.actorName}</strong>
                                  <span className="font-mono text-[#7B5B27]">{ev.action}</span>
                                  {ev.targetName && (
                                    <span className="text-[#565C68]">→ {ev.targetName}</span>
                                  )}
                                  {ev.reason && (
                                    <span className="text-red-600">({ev.reason})</span>
                                  )}
                                </div>
                                <span className="text-[10.5px] text-[#868C98] tabular-nums">
                                  {new Date(ev.createdAt).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
