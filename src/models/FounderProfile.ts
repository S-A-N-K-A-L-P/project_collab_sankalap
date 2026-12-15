import { Schema, model, models } from "mongoose";

export const FOUNDER_VERTICALS = [
  "FinTech",
  "EdTech",
  "AI & SaaS",
  "HealthTech",
  "AgriTech",
  "Logistics",
  "Climate & EV",
  "Consumer & D2C",
] as const;

export const FOUNDER_ARCHETYPES = [
  "Technical / CTO",
  "Product & Design",
  "GTM / Sales / Growth",
  "Domain / Ops / Finance",
  "Solo Founder",
] as const;

export const FOUNDER_STAGES = [
  "Exploring Ideas",
  "Validating Problem",
  "MVP Built",
  "Early Revenue",
  "Seed Backed",
] as const;

export const FOUNDER_COMMITMENTS = [
  "Full-time Now",
  "Transitioning (30–90d)",
  "Nights & Weekends",
] as const;

const TractionCardSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 90 },
    metric: { type: String, default: "", trim: true, maxlength: 48 },
    description: { type: String, default: "", trim: true, maxlength: 260 },
    url: { type: String, default: "", trim: true, maxlength: 260 },
    verified: { type: Boolean, default: false },
    source: { type: String, enum: ["manual", "github", "sankalp"], default: "manual" },
  },
  { _id: false }
);

const ExperienceItemSchema = new Schema(
  {
    role: { type: String, required: true, trim: true, maxlength: 80 },
    company: { type: String, required: true, trim: true, maxlength: 80 },
    period: { type: String, default: "", trim: true, maxlength: 40 },
    highlight: { type: String, default: "", trim: true, maxlength: 240 },
  },
  { _id: false }
);

const EducationItemSchema = new Schema(
  {
    institution: { type: String, required: true, trim: true, maxlength: 100 },
    degree: { type: String, default: "", trim: true, maxlength: 80 },
    year: { type: String, default: "", trim: true, maxlength: 20 },
  },
  { _id: false }
);

const FounderProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    handle: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    headline: { type: String, default: "", trim: true, maxlength: 140 },
    avatarUrl: { type: String, default: "" },
    coverPhotoUrl: { type: String, default: "" },
    galleryPhotos: { type: [String], default: [] },
    city: { type: String, default: "Bengaluru", trim: true, maxlength: 60 },
    remoteOk: { type: Boolean, default: true },

    // Core vertical & founder identity
    archetype: { type: String, enum: FOUNDER_ARCHETYPES, default: "Technical / CTO" },
    yearsExperience: { type: Number, default: 2, min: 0, max: 50 },
    primaryVertical: { type: String, enum: FOUNDER_VERTICALS, default: "FinTech", index: true },
    secondaryVerticals: { type: [String], default: [] },
    subDomainTags: { type: [String], default: [] },

    // Startup thesis & execution stage
    startupName: { type: String, default: "", trim: true, maxlength: 80 },
    thesis: { type: String, default: "", trim: true, maxlength: 360 },
    stage: { type: String, enum: FOUNDER_STAGES, default: "Validating Problem" },
    commitment: { type: String, enum: FOUNDER_COMMITMENTS, default: "Full-time Now" },

    // Co-founder specification ("Looking For")
    lookingForRoles: { type: [String], default: ["GTM / Sales / Growth"] },
    lookingForNote: { type: String, default: "", trim: true, maxlength: 280 },
    equityRange: { type: String, default: "Equal 50/50", trim: true, maxlength: 40 },

    // Executive Resume / Proof-of-Work Dossier
    tractionCards: { type: [TractionCardSchema], default: [] },
    experience: { type: [ExperienceItemSchema], default: [] },
    education: { type: [EducationItemSchema], default: [] },
    skills: { type: [String], default: [] },
    linkedinUrl: { type: String, default: "", trim: true },
    githubUrl: { type: String, default: "", trim: true },
    websiteUrl: { type: String, default: "", trim: true },
    pitchNote: { type: String, default: "", trim: true, maxlength: 240 },

    // Verification & Executive Privacy
    verifiedSources: {
      github: { type: Boolean, default: false },
      linkedin: { type: Boolean, default: false },
      workEmail: { type: Boolean, default: false },
      sankalpVerified: { type: Boolean, default: false },
    },
    stealthDomains: { type: [String], default: [] },
    themeId: {
      type: String,
      enum: ["obsidian", "alabaster", "fintech_ledger", "swiss_minimal"],
      default: "alabaster",
    },
    isListed: { type: Boolean, default: true },
    dossierViews: { type: Number, default: 0 },
  },
  { timestamps: true }
);

FounderProfileSchema.index({ primaryVertical: 1, isListed: 1, updatedAt: -1 });

const FounderProfile = models.FounderProfile || model("FounderProfile", FounderProfileSchema);
export default FounderProfile;
