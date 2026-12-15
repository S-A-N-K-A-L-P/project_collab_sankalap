import type { WorkspaceRole, WorkspaceType } from "@/lib/workspaceRbac";

export interface GrowthWorkspaceOption {
  workspaceType: WorkspaceType;
  workspaceId: string;
  name: string;
  slug: string;
  subtitle: string;
  role: WorkspaceRole;
  effectivePermissions: string[];
}

export interface LeadTimelineItemDto {
  id: string;
  type: string;
  summary: string;
  actorName: string;
  createdAt: string;
}

export interface GrowthLeadDto {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  company: string;
  companyDomain?: string;
  roleTitle: string;
  seniorityTier: string;
  vertical: string;
  techStack: string[];
  source: string;
  sourcesHistory?: string[];
  tags: string[];
  notes: string;
  stage: string;
  ownerName?: string;
  score: number;
  grade: "hot" | "warm" | "nurture";
  scoreBreakdown: { fit: number; intent: number; velocity: number; completeness: number };
  scoreFactors: string[];
  aiRationale: string;
  recommendedAction: string;
  aiProvider?: string;
  handoffThreshold: number;
  handedOffAt?: string | null;
  engagementCount: number;
  dealValueInr: number;
  consentStatus: "granted" | "pending" | "revoked";
  doNotContact: boolean;
  erasedAt?: string | null;
  timeline: LeadTimelineItemDto[];
  sla?: {
    slaHours: number;
    slaDueAt: string;
    status: "met" | "on_track" | "at_risk" | "breached";
    remainingMinutes: number;
  };
  createdAt: string;
}

export interface GrowthFollowUpDto {
  _id: string;
  leadId: string;
  leadName: string;
  leadEmail: string;
  channel: "email" | "linkedin" | "whatsapp";
  tone: string;
  objective: string;
  subject: string;
  body: string;
  status: "pending_approval" | "approved" | "sent" | "rejected";
  aiProvider?: string;
  createdAt: string;
  sentAt?: string | null;
}

export interface GrowthContentItemDto {
  _id: string;
  title: string;
  contentType: string;
  channel: string;
  hook: string;
  body: string;
  cta: string;
  keywords: string[];
  brandVoice: string;
  vertical: string;
  status: "draft" | "in_review" | "approved" | "scheduled" | "published";
  scheduledDate?: string | null;
  metrics?: { impressions: number; clicks: number; leadsAttributed: number };
  aiProvider?: string;
  createdAt: string;
}

export interface GrowthCampaignDto {
  _id: string;
  name: string;
  vertical: string;
  icp: string;
  productSummary: string;
  goal: string;
  budgetInr: number;
  channels: string[];
  status: "draft" | "approved" | "active" | "paused" | "completed";
  positioningHook: string;
  adVariants: Array<{ channel: string; headline: string; primaryText: string; cta: string }>;
  emailSequence: Array<{ day: number; subject: string; goal: string; outline: string }>;
  channelSplit: Array<{ channel: string; percent: number; budgetInr: number }>;
  kpis: { targetLeads: number; targetCplInr: number; projectedRoas: number };
  actuals: { spendInr: number; leadsGenerated: number; revenueAttributedInr: number };
  aiProvider?: string;
  createdAt: string;
}

export interface GrowthAnalyticsDto {
  aiEngine: { configured: boolean; provider: string; model: string };
  canExport: boolean;
  canReadAudit: boolean;
  kpis: {
    totalLeads: number;
    hotLeads: number;
    avgScore: number;
    slaCompliancePct: number;
    pipelineValueInr: number;
    wonRevenueInr: number;
    totalSpendInr: number;
    roas: number;
    followupsApproved: number;
    followupsPending: number;
    contentPublished: number;
    activeCampaigns: number;
  };
  funnel: Array<{ stage: string; count: number }>;
  sourceAttribution: Array<{ source: string; leads: number; hot: number }>;
  campaignPerformance: Array<{
    name: string;
    budgetK: number;
    spendK: number;
    revenueK: number;
    leads: number;
    targetLeads: number;
  }>;
  auditEvents: Array<{
    _id: string;
    action: string;
    resourceType: string;
    outcome: string;
    reason?: string;
    createdAt: string;
  }>;
}
