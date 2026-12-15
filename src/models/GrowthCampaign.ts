import { Schema, model, models } from "mongoose";

/**
 * GrowthCampaign — End-to-end AI Marketing Campaign Generator blueprint & performance ledger.
 */
const GrowthCampaignSchema = new Schema(
  {
    workspaceType: { type: String, enum: ["org", "venture"], required: true },
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    vertical: { type: String, default: "AI & SaaS", trim: true, maxlength: 60 },
    icp: { type: String, default: "", trim: true, maxlength: 180 },
    productSummary: { type: String, default: "", trim: true, maxlength: 400 },
    goal: { type: String, default: "Pipeline & Demos", trim: true, maxlength: 120 },
    budgetInr: { type: Number, default: 50000, min: 0 },
    channels: { type: [String], default: ["LinkedIn", "Email", "Google Ads"] },
    status: {
      type: String,
      enum: ["draft", "approved", "active", "paused", "completed"],
      default: "draft",
      index: true,
    },
    positioningHook: { type: String, default: "", trim: true, maxlength: 320 },
    adVariants: {
      type: [
        {
          channel: String,
          headline: String,
          primaryText: String,
          cta: String,
        },
      ],
      default: [],
    },
    emailSequence: {
      type: [
        {
          day: Number,
          subject: String,
          goal: String,
          outline: String,
        },
      ],
      default: [],
    },
    channelSplit: {
      type: [
        {
          channel: String,
          percent: Number,
          budgetInr: Number,
        },
      ],
      default: [],
    },
    kpis: {
      targetLeads: { type: Number, default: 0 },
      targetCplInr: { type: Number, default: 0 },
      projectedRoas: { type: Number, default: 0 },
    },
    actuals: {
      spendInr: { type: Number, default: 0 },
      leadsGenerated: { type: Number, default: 0 },
      revenueAttributedInr: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    aiProvider: { type: String, default: "open-heuristic-fallback" },
  },
  { timestamps: true }
);

const GrowthCampaign =
  models.GrowthCampaign || model("GrowthCampaign", GrowthCampaignSchema);
export default GrowthCampaign;
