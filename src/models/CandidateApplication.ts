import { Schema, model, models } from "mongoose";

const InterviewFeedbackSchema = new Schema(
  {
    reviewerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    notes: { type: String, required: true, trim: true, maxlength: 2000 },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

/**
 * CandidateApplication — Stores an immutable `profileSnapshot` at submission time so
 * later edits to a user's shared profile never silently rewrite submitted applications.
 * Internal `interviewFeedback` is strictly restricted to authorized workspace reviewers.
 */
const CandidateApplicationSchema = new Schema(
  {
    workspaceType: { type: String, enum: ["org", "venture"], required: true },
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    campaignId: { type: String, required: true, trim: true, index: true },
    applicantUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    stage: {
      type: String,
      enum: ["applied", "screening", "interview", "offer", "hired", "rejected", "withdrawn"],
      default: "applied",
    },
    /** Frozen snapshot captured at application time */
    profileSnapshot: { type: Schema.Types.Mixed, required: true },
    interviewFeedback: { type: [InterviewFeedbackSchema], default: [] },
  },
  { timestamps: true }
);

CandidateApplicationSchema.index({ workspaceId: 1, campaignId: 1, applicantUserId: 1 }, { unique: true });

const CandidateApplication =
  models.CandidateApplication || model("CandidateApplication", CandidateApplicationSchema);
export default CandidateApplication;
