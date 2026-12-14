import { Schema, model, models } from "mongoose";

/**
 * EvidenceVerification — Tracks verifiable claims backed by stored Projects, GitHub,
 * or workspace/cohort review, kept separate from raw user profile fields.
 */
const EvidenceVerificationSchema = new Schema(
  {
    subjectUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    workspaceId: { type: Schema.Types.ObjectId, default: null },
    claim: { type: String, required: true, trim: true, maxlength: 180 },
    metric: { type: String, default: "", trim: true, maxlength: 60 },
    source: {
      type: String,
      enum: ["sankalp_project", "github", "work_email", "linkedin", "manual"],
      default: "sankalp_project",
    },
    evidenceUrl: { type: String, default: "", trim: true, maxlength: 260 },
    reviewerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected", "revoked"],
      default: "pending",
      index: true,
    },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: "", trim: true, maxlength: 240 },
  },
  { timestamps: true }
);

const EvidenceVerification =
  models.EvidenceVerification || model("EvidenceVerification", EvidenceVerificationSchema);
export default EvidenceVerification;
