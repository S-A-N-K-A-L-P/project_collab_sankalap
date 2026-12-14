import { Schema, model, models } from "mongoose";
import { CARD_TYPES } from "@/lib/workspaceRbac";

/**
 * IdentityCard — Purpose-specific optional cards attached to a single User account.
 * Cards express WHO someone is and WHAT they want (Builder, Founder, Candidate, Mentor).
 *
 * SECURITY INVARIANT: Cards are completely decoupled from Workspace RBAC.
 * Activating a `founder` card NEVER grants admin/owner/billing access to any venture.
 */
const IdentityCardSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    cardType: {
      type: String,
      enum: CARD_TYPES,
      required: true,
    },
    isActive: { type: Boolean, default: false },
    /** Strictly opt-in discovery visibility (default false) */
    discoverable: { type: Boolean, default: false },
    /** Subset of the user's stored Project references highlighted on this card */
    selectedProjectIds: [{ type: Schema.Types.ObjectId, ref: "Project" }],

    builderData: {
      availability: { type: String, default: "Open to projects", trim: true, maxlength: 80 },
      workSamplesNote: { type: String, default: "", trim: true, maxlength: 280 },
      preferredEngagements: { type: [String], default: [] },
    },

    founderData: {
      ventureName: { type: String, default: "", trim: true, maxlength: 80 },
      primaryVertical: { type: String, default: "AI & SaaS", trim: true, maxlength: 50 },
      archetype: { type: String, default: "Technical / CTO", trim: true, maxlength: 60 },
      stage: { type: String, default: "Validating Problem", trim: true, maxlength: 50 },
      commitment: { type: String, default: "Full-time Now", trim: true, maxlength: 50 },
      thesis: { type: String, default: "", trim: true, maxlength: 360 },
      lookingForRoles: { type: [String], default: ["GTM / Sales / Growth"] },
      equityRange: { type: String, default: "Equal 50/50", trim: true, maxlength: 40 },
    },

    candidateData: {
      desiredRoles: { type: [String], default: [] },
      preferredLocations: { type: [String], default: [] },
      remoteOk: { type: Boolean, default: true },
      availability: { type: String, default: "30 days", trim: true, maxlength: 60 },
      /** STRICTLY PRIVATE — never returned on public portfolio or discovery responses */
      privateResumeUrl: { type: String, default: "", trim: true, maxlength: 300 },
      salaryExpectation: { type: String, default: "", trim: true, maxlength: 60 },
      noticePeriod: { type: String, default: "", trim: true, maxlength: 40 },
    },

    mentorData: {
      expertiseAreas: { type: [String], default: [] },
      mentoringAvailability: { type: String, default: "2 hrs / week", trim: true, maxlength: 80 },
      sessionFormat: { type: String, default: "1:1 Office Hours", trim: true, maxlength: 80 },
    },
  },
  { timestamps: true }
);

IdentityCardSchema.index({ userId: 1, cardType: 1 }, { unique: true });
IdentityCardSchema.index({ cardType: 1, isActive: 1, discoverable: 1 });

const IdentityCard = models.IdentityCard || model("IdentityCard", IdentityCardSchema);
export default IdentityCard;
