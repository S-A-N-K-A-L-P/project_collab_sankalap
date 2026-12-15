import { Schema, model, models } from "mongoose";

/**
 * GrowthContentItem — Powers both the AI Content Marketing Assistant and
 * the Social Media Content Planner calendar with human-in-the-loop publishing controls.
 */
const GrowthContentItemSchema = new Schema(
  {
    workspaceType: { type: String, enum: ["org", "venture"], required: true },
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    contentType: {
      type: String,
      enum: [
        "blog",
        "linkedin_post",
        "x_thread",
        "instagram_reel",
        "email_newsletter",
        "landing_copy",
        "case_study",
      ],
      default: "linkedin_post",
    },
    channel: {
      type: String,
      enum: ["linkedin", "x", "instagram", "blog", "email", "youtube"],
      default: "linkedin",
    },
    hook: { type: String, default: "", trim: true, maxlength: 300 },
    body: { type: String, required: true, trim: true, maxlength: 6000 },
    cta: { type: String, default: "", trim: true, maxlength: 200 },
    keywords: { type: [String], default: [] },
    brandVoice: { type: String, default: "Authoritative & Clear", trim: true, maxlength: 80 },
    vertical: { type: String, default: "AI & SaaS", trim: true, maxlength: 60 },
    status: {
      type: String,
      enum: ["draft", "in_review", "approved", "scheduled", "published"],
      default: "draft",
      index: true,
    },
    scheduledDate: { type: Date, default: null },
    campaignId: { type: Schema.Types.ObjectId, ref: "GrowthCampaign", default: null },
    metrics: {
      impressions: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
      leadsAttributed: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    aiProvider: { type: String, default: "open-heuristic-fallback" },
  },
  { timestamps: true }
);

const GrowthContentItem =
  models.GrowthContentItem || model("GrowthContentItem", GrowthContentItemSchema);
export default GrowthContentItem;
