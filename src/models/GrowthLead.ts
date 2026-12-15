import { Schema, model, models } from "mongoose";
import { LEAD_SOURCES, LEAD_STAGES } from "@/lib/growthScoring";

const LeadTimelineEventSchema = new Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: [
        "ingested",
        "enriched",
        "scored",
        "followup_drafted",
        "followup_approved",
        "followup_sent",
        "stage_changed",
        "content_engaged",
        "handoff",
        "privacy_updated",
      ],
      required: true,
    },
    summary: { type: String, required: true, trim: true, maxlength: 360 },
    actorName: { type: String, default: "AI Core", trim: true, maxlength: 80 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * GrowthLead — Centralized, deduplicated multi-source lead record scoped to a Venture or Org.
 * Includes automatic enrichment, explainable 0–100 AI score, SLA timer, sales handoff,
 * unified interaction timeline, and DPDP / GDPR consent & erasure controls.
 */
const GrowthLeadSchema = new Schema(
  {
    workspaceType: { type: String, enum: ["org", "venture"], required: true },
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },

    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 140 },
    phone: { type: String, default: "", trim: true, maxlength: 32 },
    company: { type: String, default: "", trim: true, maxlength: 100 },
    companyDomain: { type: String, default: "", trim: true, maxlength: 100 },
    roleTitle: { type: String, default: "", trim: true, maxlength: 100 },
    seniorityTier: {
      type: String,
      enum: ["executive", "director", "manager", "ic"],
      default: "ic",
    },
    vertical: { type: String, default: "AI & SaaS", trim: true, maxlength: 60 },
    techStack: { type: [String], default: [] },
    source: { type: String, enum: LEAD_SOURCES, default: "web_form" },
    sourcesHistory: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    notes: { type: String, default: "", trim: true, maxlength: 800 },

    stage: { type: String, enum: LEAD_STAGES, default: "new", index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    ownerName: { type: String, default: "", trim: true, maxlength: 80 },

    // AI Scoring & Sales Handoff
    score: { type: Number, default: 0, min: 0, max: 100, index: true },
    grade: { type: String, enum: ["hot", "warm", "nurture"], default: "nurture" },
    scoreBreakdown: {
      fit: { type: Number, default: 0 },
      intent: { type: Number, default: 0 },
      velocity: { type: Number, default: 0 },
      completeness: { type: Number, default: 0 },
    },
    scoreFactors: { type: [String], default: [] },
    aiRationale: { type: String, default: "", trim: true, maxlength: 460 },
    recommendedAction: { type: String, default: "", trim: true, maxlength: 280 },
    aiProvider: { type: String, default: "open-heuristic-fallback" },
    handoffThreshold: { type: Number, default: 75 },
    handedOffAt: { type: Date, default: null },

    // SLA Timers & Attribution
    slaDueAt: { type: Date, default: null },
    firstResponseAt: { type: Date, default: null },
    engagementCount: { type: Number, default: 0 },
    dealValueInr: { type: Number, default: 0 },
    campaignId: { type: Schema.Types.ObjectId, ref: "GrowthCampaign", default: null },

    // DPDP / GDPR Privacy Controls
    consentStatus: {
      type: String,
      enum: ["granted", "pending", "revoked"],
      default: "granted",
    },
    consentSource: { type: String, default: "web_opt_in", trim: true, maxlength: 80 },
    doNotContact: { type: Boolean, default: false },
    erasedAt: { type: Date, default: null },

    timeline: { type: [LeadTimelineEventSchema], default: [] },
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Workspace-scoped unique email index enforces clean multi-source deduplication
GrowthLeadSchema.index({ workspaceType: 1, workspaceId: 1, email: 1 }, { unique: true });
GrowthLeadSchema.index({ workspaceType: 1, workspaceId: 1, score: -1 });

const GrowthLead = models.GrowthLead || model("GrowthLead", GrowthLeadSchema);
export default GrowthLead;
