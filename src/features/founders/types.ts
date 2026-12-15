import type { FounderCapabilities } from "@/lib/founderRbac";
import type { AppRole } from "@/lib/roles";

export interface TractionCardDto {
  id: string;
  title: string;
  metric: string;
  description: string;
  url?: string;
  verified: boolean;
  source: "manual" | "github" | "sankalp";
}

export interface ExperienceDto {
  role: string;
  company: string;
  period: string;
  highlight: string;
}

export interface CompatibilityDto {
  total: number;
  roleFit: number;
  verticalFit: number;
  commitmentFit: number;
  stageGeoFit: number;
  summary: string;
}

export interface FounderProfileDto {
  _id?: string;
  userId: string;
  handle: string;
  fullName: string;
  headline: string;
  avatarUrl?: string;
  coverPhotoUrl?: string;
  galleryPhotos?: string[];
  city: string;
  remoteOk: boolean;
  archetype: string;
  primaryVertical: string;
  secondaryVerticals?: string[];
  startupName: string;
  thesis: string;
  stage: string;
  commitment: string;
  lookingForRoles: string[];
  lookingForNote: string;
  equityRange: string;
  tractionCards: TractionCardDto[];
  experience: ExperienceDto[];
  skills: string[];
  linkedinUrl: string;
  githubUrl: string;
  websiteUrl: string;
  stealthDomains?: string[];
  themeId: string;
  isListed: boolean;
  dossierViews: number;
  verifiedSources: {
    github: boolean;
    linkedin: boolean;
    workEmail: boolean;
    sankalpVerified: boolean;
  };
  platformRole?: string;
  compatibility?: CompatibilityDto;
  pitchState?: { status: string; direction: "sent" | "received" } | null;
  isSample?: boolean;
  isCommunityBuilder?: boolean;
}

export interface FounderPitchDto {
  _id: string;
  fromUserId: string;
  toUserId: string;
  vertical: string;
  whyAlign: string;
  whatIBring: string;
  agenda: string;
  compatibilityScore: number;
  status: string;
  direction: "sent" | "received";
  otherProfile: FounderProfileDto | null;
}

export interface FounderMessageDto {
  id: string;
  text: string;
  mine: boolean;
  createdAt: string;
}

export interface ModerationRowDto {
  profileId: string;
  userId: string;
  handle: string;
  fullName: string;
  headline: string;
  primaryVertical: string;
  archetype: string;
  stage: string;
  city: string;
  isListed: boolean;
  dossierViews: number;
  tractionCount: number;
  verifiedSources: {
    github: boolean;
    linkedin: boolean;
    workEmail: boolean;
    sankalpVerified: boolean;
  };
  email: string;
  role: AppRole;
  isPro: boolean;
}

export interface FounderRepairReportDto {
  totalUsers: number;
  existingProfiles: number;
  createdCount: number;
  repairedCount: number;
  skippedAlreadyHealthy: number;
  proofCardsAttached: number;
  handlesRepaired: number;
  verticalBreakdown: Record<string, number>;
  ranAt: string;
}

export interface ModerationResponseDto {
  capabilities: FounderCapabilities;
  summary: {
    totalFounders: number;
    totalUsers?: number;
    unmigratedUsers?: number;
    verifiedFounders: number;
    delistedFounders: number;
    totalPitches: number;
  };
  founders: ModerationRowDto[];
}
