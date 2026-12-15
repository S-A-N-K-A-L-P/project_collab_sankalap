"use client";

import { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  FileText,
  Send,
  Sparkles,
  ThumbsDown,
  Wand2,
} from "lucide-react";
import type {
  GrowthContentItemDto,
  GrowthFollowUpDto,
  GrowthLeadDto,
  GrowthWorkspaceOption,
} from "./types";

/* ── MODULE 3: AUTOMATED FOLLOW-UP ASSISTANT (HUMAN-IN-THE-LOOP) ─────────── */
export function FollowUpTab({
  workspace,
  leads,
  followups,
  preselectedLeadId,
  onRefresh,
  onNotify,
}: {
  workspace: GrowthWorkspaceOption;
  leads: GrowthLeadDto[];
  followups: GrowthFollowUpDto[];
  preselectedLeadId?: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const eligibleLeads = leads.filter((l) => !l.doNotContact && l.consentStatus !== "revoked");
  const [leadId, setLeadId] = useState(preselectedLeadId || eligibleLeads[0]?._id || "");
  const [channel, setChannel] = useState<"email" | "linkedin" | "whatsapp">("email");
  const [tone, setTone] = useState("Consultative");
  const [objective, setObjective] = useState("Book 15-min discovery & pilot walkthrough");
  const [busy, setBusy] = useState(false);

  const selectedId = leadId || preselectedLeadId || eligibleLeads[0]?._id || "";

  const generateDraft = async () => {
    if (!selectedId) {
      onNotify("Select an eligible lead first.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/growth/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          leadId: selectedId,
          channel,
          tone,
          objective,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not draft follow-up");
      onNotify(`Draft generated via ${json.followup.aiProvider} — ready for human review.`);
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (followupId: string, status: "approved" | "sent" | "rejected") => {
    setBusy(true);
    try {
      const res = await fetch("/api/growth/followups", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          followupId,
          status,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Update failed");
      onNotify(
        status === "sent"
          ? "Follow-up dispatched & logged to lead SLA timeline."
          : `Follow-up marked ${status}.`
      );
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* AI Follow-Up Generator Card */}
      <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#181A1F]">AI Follow-Up Assistant</h2>
            <p className="text-xs text-[#565C68]">
              Drafts personalized outreach grounded in lead context &amp; score. Every message waits for explicit human approval before dispatch.
            </p>
          </div>
          <span className="rounded-full bg-[#F4ECE0] px-3 py-1 text-[11px] font-bold text-[#7B5B27]">
            Human-in-the-Loop Gate
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <select
            value={selectedId}
            onChange={(e) => setLeadId(e.target.value)}
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
          >
            {eligibleLeads.length === 0 && <option value="">No consented leads yet</option>}
            {eligibleLeads.map((l) => (
              <option key={l._id} value={l._id}>
                {l.fullName} · {l.company} ({l.score})
              </option>
            ))}
          </select>

          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as "email" | "linkedin" | "whatsapp")}
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
          >
            <option value="email">Channel: Email</option>
            <option value="linkedin">Channel: LinkedIn DM</option>
            <option value="whatsapp">Channel: WhatsApp</option>
          </select>

          <select
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
          >
            <option value="Consultative">Tone: Consultative</option>
            <option value="Executive">Tone: Executive Brief</option>
            <option value="Friendly">Tone: Warm &amp; Friendly</option>
            <option value="Urgent">Tone: High-Priority SLA</option>
          </select>

          <button
            type="button"
            disabled={busy || !selectedId}
            onClick={generateDraft}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#8E6B32] px-4 py-2 font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-50"
          >
            <Wand2 className="h-3.5 w-3.5" />
            {busy ? "Drafting..." : "Generate AI Draft"}
          </button>
        </div>

        <input
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          placeholder="Outreach objective (e.g. Share FinTech benchmark & invite to 15-min call)"
          className="mt-2.5 w-full rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 text-xs"
        />
      </section>

      {/* Approval Queue */}
      <div className="space-y-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#565C68]">
          Approval &amp; Dispatch Queue ({followups.length})
        </div>
        {followups.length === 0 ? (
          <div className="rounded-2xl border border-[#E9E3D8] bg-white p-8 text-center text-xs text-[#565C68]">
            No follow-up drafts yet. Select a lead above and generate your first AI draft.
          </div>
        ) : (
          followups.map((f) => (
            <div key={f._id} className="rounded-2xl border border-[#E9E3D8] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-[#181A1F]">{f.leadName}</span>
                  <span className="ml-2 text-xs text-[#868C98]">{f.leadEmail}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold">
                  <span className="rounded-full bg-[#F4F1EB] px-2.5 py-0.5 uppercase text-[#565C68]">
                    {f.channel}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 capitalize ${
                      f.status === "sent"
                        ? "bg-[#E3F4EC] text-[#157A52]"
                        : f.status === "approved"
                          ? "bg-[#EAEFFF] text-[#2D55D6]"
                          : f.status === "rejected"
                            ? "bg-red-100 text-red-700"
                            : "bg-[#F4ECE0] text-[#7B5B27]"
                    }`}
                  >
                    {f.status.replace("_", " ")}
                  </span>
                </div>
              </div>

              {f.subject && (
                <div className="mt-2 text-xs font-bold text-[#181A1F]">Subject: {f.subject}</div>
              )}
              <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-[#F0EBE1] bg-[#FAF8F3] p-3 font-sans text-xs leading-relaxed text-[#3E4450]">
                {f.body}
              </pre>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#868C98]">
                  <Sparkles className="mr-1 inline h-3 w-3 text-[#8E6B32]" />
                  {f.aiProvider || "ai-core"} · {f.tone}
                </span>

                {f.status === "pending_approval" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(f._id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E9E3D8] px-3 py-1.5 text-xs font-semibold text-[#565C68] hover:text-red-600"
                    >
                      <ThumbsDown className="h-3 w-3" /> Reject
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(f._id, "approved")}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D9C7A7] bg-[#FBF7EE] px-3 py-1.5 text-xs font-semibold text-[#7B5B27]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(f._id, "sent")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#8E6B32] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                    >
                      <Send className="h-3 w-3" /> Approve &amp; Send
                    </button>
                  </div>
                )}
                {f.status === "approved" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateStatus(f._id, "sent")}
                    className="inline-flex items-center gap-1 rounded-full bg-[#157A52] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Send className="h-3 w-3" /> Mark Dispatched
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ── MODULES 4 & 5: AI CONTENT MARKETING ASSISTANT + SOCIAL PLANNER ──────── */
export function ContentAndPlannerTab({
  workspace,
  items,
  mode,
  onRefresh,
  onNotify,
}: {
  workspace: GrowthWorkspaceOption;
  items: GrowthContentItemDto[];
  mode: "studio" | "planner";
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [contentType, setContentType] = useState("linkedin_post");
  const [channel, setChannel] = useState("linkedin");
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("Indian SaaS & FinTech Founders");
  const [brandVoice, setBrandVoice] = useState("Editorial, Data-Backed & Direct");
  const [vertical, setVertical] = useState("AI & SaaS");
  const [scheduledDate, setScheduledDate] = useState(
    new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
  );
  const [busy, setBusy] = useState(false);

  const generateContent = async () => {
    if (!topic.trim()) {
      onNotify("Enter a content topic or campaign theme.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/growth/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          contentType,
          channel,
          topic: topic.trim(),
          audience,
          brandVoice,
          vertical,
          scheduledDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Generation failed");
      onNotify(`Generated & added "${json.item.title}" to Social Planner.`);
      setTopic("");
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const advanceStatus = async (
    itemId: string,
    status: "in_review" | "approved" | "scheduled" | "published"
  ) => {
    setBusy(true);
    try {
      const res = await fetch("/api/growth/content", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceType: workspace.workspaceType,
          workspaceId: workspace.workspaceId,
          itemId,
          status,
        }),
      });
      if (!res.ok) throw new Error("Status update failed");
      onNotify(`Content moved to ${status.replace("_", " ")}.`);
      await onRefresh();
    } catch (e: unknown) {
      onNotify(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {mode === "studio" && (
        <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#181A1F]">AI Content Marketing Assistant</h2>
              <p className="text-xs text-[#565C68]">
                Generate SEO articles, LinkedIn posts, X threads, landing copy, and case studies — automatically queued into your Social Planner as human-reviewed drafts.
              </p>
            </div>
            <FileText className="h-5 w-5 text-[#8E6B32]" />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
            <select
              value={contentType}
              onChange={(e) => {
                setContentType(e.target.value);
                if (e.target.value === "linkedin_post") setChannel("linkedin");
                else if (e.target.value === "x_thread") setChannel("x");
                else if (e.target.value === "instagram_reel") setChannel("instagram");
                else if (e.target.value === "email_newsletter") setChannel("email");
                else setChannel("blog");
              }}
              className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
            >
              <option value="linkedin_post">LinkedIn Thought Leadership</option>
              <option value="blog">SEO Blog Article</option>
              <option value="x_thread">X / Twitter Thread</option>
              <option value="instagram_reel">Instagram Reel Script</option>
              <option value="email_newsletter">Email Newsletter</option>
              <option value="landing_copy">Landing Page Copy</option>
              <option value="case_study">Customer Case Study</option>
            </select>

            <input
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="Target audience"
              className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
            />
            <input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
            />
          </div>

          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3 text-xs">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic / angle * (e.g. How AI lead scoring cuts B2B CAC by 35%)"
              className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2 sm:col-span-2"
            />
            <input
              value={brandVoice}
              onChange={(e) => setBrandVoice(e.target.value)}
              placeholder="Brand voice"
              className="rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-2"
            />
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <input
              value={vertical}
              onChange={(e) => setVertical(e.target.value)}
              placeholder="Vertical"
              className="w-40 rounded-xl border border-[#E9E3D8] bg-[#FAF8F3] px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={busy || !topic.trim()}
              onClick={generateContent}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-50"
            >
              <Wand2 className="h-3.5 w-3.5" />
              {busy ? "Generating with Llama 3.3..." : "Generate Content Asset"}
            </button>
          </div>
        </section>
      )}

      {/* Social Media Content Planner / Asset Library */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#565C68]">
            <Calendar className="h-3.5 w-3.5 text-[#8E6B32]" />
            {mode === "planner"
              ? `Social Media Content Calendar (${items.length})`
              : `Generated Content Assets (${items.length})`}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-[#E9E3D8] bg-white p-8 text-center text-xs text-[#565C68]">
            No content items scheduled yet. Generate one in Content Studio or load Demo Data.
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item._id}
                className="flex flex-col justify-between rounded-2xl border border-[#E9E3D8] bg-white p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-[#F4ECE0] px-2.5 py-0.5 uppercase text-[#7B5B27]">
                        {item.channel}
                      </span>
                      <span className="rounded-full border border-[#E9E3D8] bg-[#FAF8F3] px-2 py-0.5 text-[#565C68]">
                        {item.contentType.replace("_", " ")}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 uppercase ${
                        item.status === "published"
                          ? "bg-[#E3F4EC] text-[#157A52]"
                          : item.status === "scheduled" || item.status === "approved"
                            ? "bg-[#EAEFFF] text-[#2D55D6]"
                            : "bg-[#F4F1EB] text-[#565C68]"
                      }`}
                    >
                      {item.status.replace("_", " ")}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold text-[#181A1F]">{item.title}</h3>
                  {item.hook && (
                    <p className="mt-1 text-xs italic text-[#7B5B27]">&ldquo;{item.hook}&rdquo;</p>
                  )}
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-[#4B525E]">
                    {item.body}
                  </p>

                  {(item.keywords || []).length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {item.keywords.slice(0, 4).map((kw) => (
                        <span
                          key={kw}
                          className="rounded-md bg-[#FAF8F3] px-2 py-0.5 text-[10px] font-medium text-[#565C68] ring-1 ring-[#E9E3D8]"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE1] pt-3 text-[11px]">
                  <span className="text-[#868C98]">
                    {item.scheduledDate
                      ? `Scheduled: ${new Date(item.scheduledDate).toLocaleDateString()}`
                      : "Unscheduled"}
                    {item.status === "published" && item.metrics
                      ? ` · ${item.metrics.impressions} views · ${item.metrics.leadsAttributed} leads`
                      : ""}
                  </span>

                  <div className="flex gap-1.5">
                    {item.status === "draft" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => advanceStatus(item._id, "approved")}
                        className="rounded-full border border-[#D9C7A7] bg-[#FBF7EE] px-2.5 py-1 font-semibold text-[#7B5B27]"
                      >
                        Approve
                      </button>
                    )}
                    {(item.status === "in_review" || item.status === "approved") && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => advanceStatus(item._id, "scheduled")}
                        className="rounded-full bg-[#8E6B32] px-3 py-1 font-semibold text-white"
                      >
                        Schedule
                      </button>
                    )}
                    {item.status === "scheduled" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => advanceStatus(item._id, "published")}
                        className="rounded-full bg-[#157A52] px-3 py-1 font-semibold text-white"
                      >
                        Publish Now
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
