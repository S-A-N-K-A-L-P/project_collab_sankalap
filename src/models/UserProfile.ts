import { Schema, model, models } from "mongoose";

const ProfileExperienceSchema = new Schema(
  {
    role: { type: String, required: true, trim: true, maxlength: 80 },
    company: { type: String, required: true, trim: true, maxlength: 80 },
    period: { type: String, default: "", trim: true, maxlength: 40 },
    highlight: { type: String, default: "", trim: true, maxlength: 240 },
  },
  { _id: false }
);

const ProfileEducationSchema = new Schema(
  {
    institution: { type: String, required: true, trim: true, maxlength: 100 },
    degree: { type: String, default: "", trim: true, maxlength: 80 },
    year: { type: String, default: "", trim: true, maxlength: 20 },
  },
  { _id: false }
);

/**
 * UserProfile — Shared identity & professional information maintained ONCE per account.
 * Cards (Builder, Founder, Candidate, Mentor) and the personal Portfolio reference this
 * shared profile and stored Project records without duplicating core identity fields.
 */
const UserProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    headline: { type: String, default: "", trim: true, maxlength: 140 },
    bio: { type: String, default: "", trim: true, maxlength: 600 },
    location: { type: String, default: "", trim: true, maxlength: 80 },
    avatarUrl: { type: String, default: "", trim: true, maxlength: 300 },
    skills: { type: [String], default: [] },
    experience: { type: [ProfileExperienceSchema], default: [] },
    education: { type: [ProfileEducationSchema], default: [] },
    links: {
      github: { type: String, default: "", trim: true, maxlength: 260 },
      linkedin: { type: String, default: "", trim: true, maxlength: 260 },
      website: { type: String, default: "", trim: true, maxlength: 260 },
      twitter: { type: String, default: "", trim: true, maxlength: 260 },
    },
    /** Projects stored once in Project collection and referenced across cards & portfolio */
    projectRefs: [{ type: Schema.Types.ObjectId, ref: "Project" }],
    /** Strictly private contact fields — never exposed on published portfolios */
    contactPrivate: {
      directEmail: { type: String, default: "", trim: true, maxlength: 120 },
      phone: { type: String, default: "", trim: true, maxlength: 32 },
    },
  },
  { timestamps: true }
);

const UserProfile = models.UserProfile || model("UserProfile", UserProfileSchema);
export default UserProfile;
