import { Schema, model, models } from "mongoose";

/**
 * GrowthFollowUp — Human-in-the-loop automated follow-up queue.
 * AI drafts personalized messages; brand-critical sends require explicit human approval.
 */
const GrowthFollowUpSchema = new Schema(
  {
    workspaceType: { type: String, enum: ["org", "venture"], required: true },
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: "GrowthLead", required: true, index: true },
    leadName: { type: String, required: true, trim: true, maxlength: 100 },
    leadEmail: { type: String, required: true, trim: true, maxlength: 140 },
    channel: { type: String, enum: ["email", "linkedin", "whatsapp"], default: "email" },
    tone: { type: String, default: "Consultative", trim: true, maxlength: 40 },
    objective: { type: String, default: "Book discovery call", trim: true, maxlength: 120 },
    subject: { type: String, default: "", trim: true, maxlength: 160 },
    body: { type: String, required: true, trim: true, maxlength: 2400 },
    status: {
      type: String,
      enum: ["pending_approval", "approved", "sent", "rejected"],
      default: "pending_approval",
      index: true,
    },
    scheduledFor: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    sentAt: { type: Date, default: null },
    aiProvider: { type: String, default: "open-heuristic-fallback" },
  },
  { timestamps: true }
);

const GrowthFollowUp =
  models.GrowthFollowUp || model("GrowthFollowUp", GrowthFollowUpSchema);
export default GrowthFollowUp;
