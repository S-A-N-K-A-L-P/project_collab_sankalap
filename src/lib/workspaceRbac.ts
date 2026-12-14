/**
 * Scoped Workspace RBAC, Granular Permissions, Resource Assignment Enforcement,
 * Card-to-RBAC Isolation, and Field-Level Privacy Sanitizers.
 *
 * Pure TypeScript module (zero DB imports) so every security invariant can be
 * exhaustively verified in unit tests and reused consistently across backend routes.
 */

export const CARD_TYPES = ["builder", "founder", "candidate", "mentor"] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const PORTFOLIO_VISIBILITIES = [
  "private",
  "unlisted",
  "public",
  "restricted",
] as const;
export type PortfolioVisibility = (typeof PORTFOLIO_VISIBILITIES)[number];

export const WORKSPACE_TYPES = ["org", "venture"] as const;
export type WorkspaceType = (typeof WORKSPACE_TYPES)[number];

export const WORKSPACE_ROLES = [
  "owner",
  "admin",
  "member",
  "analyst",
  "recruiter",
  "hiring_manager",
  "interviewer",
  "mentor_reviewer",
  "guest",
] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const MEMBERSHIP_STATUSES = [
  "active",
  "invited",
  "suspended",
  "revoked",
] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const RESOURCE_TYPES = [
  "project",
  "campaign",
  "interview",
  "cohort",
  "dashboard",
  "candidate_application",
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

/**
 * Granular permissions split by module so sensitive actions (e.g. reading BI
 * metrics vs exporting vs managing source credentials, or billing vs admin)
 * are always independently controllable.
 */
export const PERMISSIONS = [
  // Members
  "members:read",
  "members:invite",
  "members:assign_role",
  "members:remove",
  // Projects & evidence
  "projects:read",
  "projects:create",
  "projects:edit",
  "projects:submit",
  "evidence:review",
  "evidence:verify",
  // Business intelligence (strictly split!)
  "bi:read_metrics",
  "bi:edit_assumptions",
  "bi:manage_sources",
  "bi:export",
  // Hiring (strictly split!)
  "hiring:create_campaign",
  "hiring:read_applications",
  "hiring:move_stage",
  "hiring:submit_feedback",
  "hiring:approve_offer",
  // Portfolio (organization/workspace portfolio)
  "portfolio:edit",
  "portfolio:publish",
  "portfolio:manage_domain",
  // Finance (can be granted as additive permission without Admin!)
  "finance:view_metrics",
  "finance:manage_subscription",
  // Governance
  "governance:read_audit",
  "governance:manage_security",
  "workspace:manage_ownership",
  "workspace:delete",
] as const;
export type PermissionKey = (typeof PERMISSIONS)[number];

export const PERMISSION_MODULES: Record<
  string,
  { label: string; permissions: PermissionKey[] }
> = {
  members: {
    label: "Members",
    permissions: ["members:read", "members:invite", "members:assign_role", "members:remove"],
  },
  projects_evidence: {
    label: "Projects & Evidence",
    permissions: [
      "projects:read",
      "projects:create",
      "projects:edit",
      "projects:submit",
      "evidence:review",
      "evidence:verify",
    ],
  },
  bi: {
    label: "Business Intelligence",
    permissions: ["bi:read_metrics", "bi:edit_assumptions", "bi:manage_sources", "bi:export"],
  },
  hiring: {
    label: "Hiring",
    permissions: [
      "hiring:create_campaign",
      "hiring:read_applications",
      "hiring:move_stage",
      "hiring:submit_feedback",
      "hiring:approve_offer",
    ],
  },
  portfolio: {
    label: "Workspace Portfolio",
    permissions: ["portfolio:edit", "portfolio:publish", "portfolio:manage_domain"],
  },
  finance: {
    label: "Finance & Billing",
    permissions: ["finance:view_metrics", "finance:manage_subscription"],
  },
  governance: {
    label: "Governance & Ownership",
    permissions: [
      "governance:read_audit",
      "governance:manage_security",
      "workspace:manage_ownership",
      "workspace:delete",
    ],
  },
};

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  analyst: "Analyst",
  recruiter: "Recruiter",
  hiring_manager: "Hiring Manager",
  interviewer: "Interviewer",
  mentor_reviewer: "Mentor / Reviewer",
  guest: "Guest",
};

/**
 * Fixed role templates backed by explicit least-privilege permission sets.
 * Notice:
 * - Recruiter has ZERO finance or BI permissions.
 * - Interviewer can ONLY read assigned interview applications & submit feedback.
 * - Analyst can read & edit assumptions, but CANNOT export or manage sources unless separately granted.
 * - Billing (`finance:manage_subscription`) can be added via `extraPermissions` without granting Admin.
 */
export const ROLE_PERMISSION_TEMPLATES: Record<WorkspaceRole, readonly PermissionKey[]> = {
  owner: [...PERMISSIONS],
  admin: [
    "members:read",
    "members:invite",
    "members:assign_role",
    "members:remove",
    "projects:read",
    "projects:create",
    "projects:edit",
    "projects:submit",
    "evidence:review",
    "evidence:verify",
    "bi:read_metrics",
    "bi:edit_assumptions",
    "bi:manage_sources",
    "bi:export",
    "hiring:create_campaign",
    "hiring:read_applications",
    "hiring:move_stage",
    "hiring:submit_feedback",
    "hiring:approve_offer",
    "portfolio:edit",
    "portfolio:publish",
    "portfolio:manage_domain",
    "governance:read_audit",
    "governance:manage_security",
  ],
  member: [
    "members:read",
    "projects:read",
    "projects:create",
    "projects:edit",
    "projects:submit",
  ],
  analyst: [
    "members:read",
    "bi:read_metrics",
    "bi:edit_assumptions",
  ],
  recruiter: [
    "members:read",
    "hiring:create_campaign",
    "hiring:read_applications",
    "hiring:move_stage",
  ],
  hiring_manager: [
    "members:read",
    "hiring:create_campaign",
    "hiring:read_applications",
    "hiring:move_stage",
    "hiring:submit_feedback",
    "hiring:approve_offer",
  ],
  interviewer: [
    "hiring:read_applications",
    "hiring:submit_feedback",
  ],
  mentor_reviewer: [
    "projects:read",
    "evidence:review",
  ],
  guest: [
    "projects:read",
  ],
};

/**
 * Roles that MUST also hold an explicit active ResourceAssignment for the
 * target resource (e.g. assigned campaign, interview, cohort, or shared item).
 */
export const RESOURCE_SCOPED_ROLES: ReadonlySet<WorkspaceRole> = new Set<WorkspaceRole>([
  "interviewer",
  "mentor_reviewer",
  "guest",
]);

export const HIRING_CAMPAIGN_SCOPED_ROLES: ReadonlySet<WorkspaceRole> = new Set<WorkspaceRole>([
  "recruiter",
  "hiring_manager",
  "interviewer",
]);

export interface MembershipRecord {
  userId: string;
  workspaceType: WorkspaceType;
  workspaceId: string;
  role: WorkspaceRole;
  extraPermissions?: PermissionKey[];
  deniedPermissions?: PermissionKey[];
  status: MembershipStatus;
  expiresAt?: Date | string | null;
  revokedAt?: Date | string | null;
}

export interface ResourceAssignmentRecord {
  userId: string;
  workspaceType: WorkspaceType;
  workspaceId: string;
  resourceType: ResourceType;
  resourceId: string;
  status: "active" | "revoked";
  expiresAt?: Date | string | null;
}

export interface AccessCheckRequest {
  actorUserId: string;
  workspaceType: WorkspaceType;
  workspaceId: string;
  requiredPermission: PermissionKey;
  /** Optional resource target for assignment & visibility gates */
  resource?: {
    type: ResourceType;
    id: string;
    workspaceId: string;
    requireAssignment?: boolean;
  };
  /** User's active cards — explicitly passed to verify cards NEVER escalate RBAC */
  activeCards?: CardType[];
  now?: Date;
}

export interface AccessDecision {
  allowed: boolean;
  reason: string;
  effectivePermissions: PermissionKey[];
}

export function resolveEffectivePermissions(membership: MembershipRecord): PermissionKey[] {
  const base = ROLE_PERMISSION_TEMPLATES[membership.role] ?? [];
  const merged = new Set<PermissionKey>(base);
  for (const extra of membership.extraPermissions ?? []) {
    if ((PERMISSIONS as readonly string[]).includes(extra)) {
      merged.add(extra);
    }
  }
  for (const denied of membership.deniedPermissions ?? []) {
    merged.delete(denied);
  }
  return Array.from(merged);
}

function isExpired(dateLike?: Date | string | null, now = new Date()): boolean {
  if (!dateLike) return false;
  const parsed = dateLike instanceof Date ? dateLike : new Date(dateLike);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() <= now.getTime();
}

/**
 * 5-Gate Authorization Engine:
 * Active membership + permitted action + correct workspace + resource assignment + visibility rules.
 *
 * Cards (`activeCards`) are intentionally ignored for authorization: activating a Founder
 * card NEVER grants workspace admin, owner, billing, or private BI access.
 */
export function evaluateWorkspaceAccess(
  request: AccessCheckRequest,
  membership: MembershipRecord | null | undefined,
  assignments: ResourceAssignmentRecord[] = []
): AccessDecision {
  const now = request.now ?? new Date();

  // Gate 1: Active membership & immediate revocation check
  if (!membership) {
    return {
      allowed: false,
      reason: "No workspace membership found.",
      effectivePermissions: [],
    };
  }
  if (membership.userId !== request.actorUserId) {
    return {
      allowed: false,
      reason: "Membership user mismatch.",
      effectivePermissions: [],
    };
  }
  if (membership.status !== "active" || membership.revokedAt) {
    return {
      allowed: false,
      reason: `Membership is ${membership.status} (access immediately revoked).`,
      effectivePermissions: [],
    };
  }
  if (isExpired(membership.expiresAt, now)) {
    return {
      allowed: false,
      reason: "Workspace membership has expired.",
      effectivePermissions: [],
    };
  }

  // Gate 2: Correct workspace isolation (cross-org / cross-venture isolation)
  if (
    membership.workspaceId !== request.workspaceId ||
    membership.workspaceType !== request.workspaceType
  ) {
    return {
      allowed: false,
      reason: "Cross-workspace access denied.",
      effectivePermissions: [],
    };
  }
  if (request.resource && request.resource.workspaceId !== request.workspaceId) {
    return {
      allowed: false,
      reason: "Resource belongs to a different workspace.",
      effectivePermissions: [],
    };
  }

  // Gate 3: Permitted action check (role template + additive extraPermissions - deniedPermissions)
  const effectivePermissions = resolveEffectivePermissions(membership);
  if (!effectivePermissions.includes(request.requiredPermission)) {
    return {
      allowed: false,
      reason: `Role '${membership.role}' lacks permission '${request.requiredPermission}'.`,
      effectivePermissions,
    };
  }

  // Gate 4: Resource assignment check
  if (request.resource) {
    const isAdminOrOwner = membership.role === "owner" || membership.role === "admin";
    const mustHaveAssignment =
      !isAdminOrOwner &&
      (Boolean(request.resource.requireAssignment) ||
        RESOURCE_SCOPED_ROLES.has(membership.role) ||
        (HIRING_CAMPAIGN_SCOPED_ROLES.has(membership.role) &&
          (request.resource.type === "campaign" ||
            request.resource.type === "interview" ||
            request.resource.type === "candidate_application")));

    if (mustHaveAssignment) {
      const hasValidAssignment = assignments.some(
        (a) =>
          a.status === "active" &&
          a.userId === request.actorUserId &&
          a.workspaceId === request.workspaceId &&
          a.workspaceType === request.workspaceType &&
          a.resourceType === request.resource!.type &&
          a.resourceId === request.resource!.id &&
          !isExpired(a.expiresAt, now)
      );

      if (!hasValidAssignment) {
        return {
          allowed: false,
          reason: `Missing active resource assignment for ${request.resource.type}:${request.resource.id}.`,
          effectivePermissions,
        };
      }
    }
  }

  return {
    allowed: true,
    reason: "Authorized",
    effectivePermissions,
  };
}

/**
 * Anti-self-promotion & role hierarchy guard for membership role changes.
 * - Prevents ANY user from self-promoting to a higher role or adding permissions to themselves.
 * - Only `owner` can assign `owner` / `admin`, transfer ownership, or modify another `owner`.
 * - `admin` can manage operational roles (`member`, `analyst`, `recruiter`, `hiring_manager`,
 *   `interviewer`, `mentor_reviewer`, `guest`) but cannot promote anyone to `admin`/`owner`
 *   or grant governance/ownership permissions.
 */
export function canModifyMembershipRole(params: {
  actorMembership: MembershipRecord;
  targetUserId: string;
  currentTargetRole?: WorkspaceRole | null;
  nextRole: WorkspaceRole;
  nextExtraPermissions?: PermissionKey[];
}): { allowed: boolean; reason: string } {
  const { actorMembership, targetUserId, currentTargetRole, nextRole, nextExtraPermissions = [] } =
    params;

  if (actorMembership.status !== "active" || actorMembership.revokedAt) {
    return { allowed: false, reason: "Actor membership is not active." };
  }

  const actorPerms = resolveEffectivePermissions(actorMembership);
  if (!actorPerms.includes("members:assign_role")) {
    return { allowed: false, reason: "Missing 'members:assign_role' permission." };
  }

  // Prevent self-promotion or self-granting extra permissions
  if (actorMembership.userId === targetUserId) {
    if (nextRole !== actorMembership.role || nextExtraPermissions.length > 0) {
      return {
        allowed: false,
        reason: "Self-promotion or self-granting permissions is forbidden.",
      };
    }
  }

  // Only Owner can grant Owner/Admin, modify existing Owners/Admins, or grant ownership/billing security perms
  const isOwner = actorMembership.role === "owner";
  const elevatedRoles: WorkspaceRole[] = ["owner", "admin"];
  const ownerOnlyPerms: PermissionKey[] = [
    "workspace:manage_ownership",
    "workspace:delete",
    "finance:manage_subscription",
    "governance:manage_security",
  ];

  if (!isOwner) {
    if (elevatedRoles.includes(nextRole)) {
      return {
        allowed: false,
        reason: "Only a workspace Owner can assign Owner or Admin roles.",
      };
    }
    if (currentTargetRole && elevatedRoles.includes(currentTargetRole)) {
      return {
        allowed: false,
        reason: "Only a workspace Owner can modify or demote an Owner or Admin.",
      };
    }
    if (nextExtraPermissions.some((p) => ownerOnlyPerms.includes(p))) {
      return {
        allowed: false,
        reason: "Only a workspace Owner can grant ownership, security, or billing subscription permissions.",
      };
    }
  }

  return { allowed: true, reason: "Allowed" };
}

/**
 * Explicit portfolio visibility gate:
 * - private: owner only
 * - unlisted: direct link allowed (non-indexed)
 * - public: public & indexable
 * - restricted: owner OR explicitly allowed viewer OR active member of an allowed workspace
 */
export function canViewPortfolio(params: {
  visibility: PortfolioVisibility;
  ownerUserId: string;
  viewerUserId?: string | null;
  allowedViewerUserIds?: string[];
  allowedWorkspaceIds?: string[];
  viewerActiveWorkspaceIds?: string[];
}): { allowed: boolean; indexable: boolean; reason: string } {
  const {
    visibility,
    ownerUserId,
    viewerUserId,
    allowedViewerUserIds = [],
    allowedWorkspaceIds = [],
    viewerActiveWorkspaceIds = [],
  } = params;

  if (viewerUserId && viewerUserId === ownerUserId) {
    return { allowed: true, indexable: visibility === "public", reason: "Owner access" };
  }

  if (visibility === "public") {
    return { allowed: true, indexable: true, reason: "Public portfolio" };
  }
  if (visibility === "unlisted") {
    return { allowed: true, indexable: false, reason: "Unlisted direct-link access" };
  }
  if (visibility === "restricted") {
    if (!viewerUserId) {
      return { allowed: false, indexable: false, reason: "Authentication required for restricted portfolio." };
    }
    if (allowedViewerUserIds.includes(viewerUserId)) {
      return { allowed: true, indexable: false, reason: "Explicitly allowed viewer" };
    }
    const workspaceSet = new Set(allowedWorkspaceIds);
    if (viewerActiveWorkspaceIds.some((id) => workspaceSet.has(id))) {
      return { allowed: true, indexable: false, reason: "Allowed workspace member" };
    }
    return { allowed: false, indexable: false, reason: "Not authorized to view restricted portfolio." };
  }

  return { allowed: false, indexable: false, reason: "Portfolio draft is private." };
}

/**
 * Guarantees that publishing or viewing a public portfolio NEVER exposes
 * private resumes, salary expectations, direct contact info, hiring activity,
 * stealth domains, or workspace business/financial metrics.
 */
export function sanitizePublicPortfolioPayload<T extends Record<string, unknown>>(
  raw: T
): Record<string, unknown> {
  const PRIVATE_KEYS = new Set([
    "privateResumeUrl",
    "resumeUrl",
    "salaryExpectation",
    "noticePeriod",
    "contactPrivate",
    "directEmail",
    "email",
    "phone",
    "hiringActivity",
    "applications",
    "interviewFeedback",
    "businessMetrics",
    "financialMetrics",
    "stealthDomains",
    "password",
  ]);

  const clean = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (PRIVATE_KEYS.has(k)) continue;
        out[k] = clean(v);
      }
      return out;
    }
    return value;
  };

  return clean(raw) as Record<string, unknown>;
}

export interface ApplicationProfileSnapshot {
  capturedAt: string;
  fullName: string;
  headline: string;
  location: string;
  skills: string[];
  experience: Array<{ role: string; company: string; period: string; highlight: string }>;
  resumeUrl: string;
  salaryExpectation: string;
  evidenceSummary: Array<{ projectId: string; title: string; verified: boolean }>;
}

/**
 * Creates a deep-cloned immutable snapshot at application submission time so later
 * edits to a candidate's shared profile never silently rewrite submitted applications.
 */
export function buildImmutableApplicationSnapshot(input: {
  fullName: string;
  headline: string;
  location: string;
  skills: string[];
  experience: Array<{ role: string; company: string; period: string; highlight: string }>;
  resumeUrl: string;
  salaryExpectation: string;
  evidenceSummary: Array<{ projectId: string; title: string; verified: boolean }>;
  now?: Date;
}): ApplicationProfileSnapshot {
  return {
    capturedAt: (input.now ?? new Date()).toISOString(),
    fullName: String(input.fullName),
    headline: String(input.headline),
    location: String(input.location),
    skills: [...input.skills],
    experience: input.experience.map((e) => ({ ...e })),
    resumeUrl: String(input.resumeUrl),
    salaryExpectation: String(input.salaryExpectation),
    evidenceSummary: input.evidenceSummary.map((ev) => ({ ...ev })),
  };
}

/**
 * Filters a candidate application for a specific workspace role:
 * - Interviewers do NOT see salary expectations or other candidates' internal compensation data.
 * - Applicants NEVER see internal interview feedback.
 */
export function sanitizeApplicationForRole(
  application: {
    id: string;
    campaignId: string;
    workspaceId: string;
    applicantUserId: string;
    stage: string;
    profileSnapshot: ApplicationProfileSnapshot;
    interviewFeedback: Array<{ reviewerUserId: string; notes: string; rating: number }>;
  },
  viewer: {
    userId: string;
    role?: WorkspaceRole | "applicant";
  }
) {
  if (viewer.role === "applicant" && viewer.userId === application.applicantUserId) {
    return {
      id: application.id,
      campaignId: application.campaignId,
      stage: application.stage,
      profileSnapshot: application.profileSnapshot,
      // Internal interview feedback is strictly withheld from applicants
    };
  }

  if (viewer.role === "interviewer") {
    return {
      id: application.id,
      campaignId: application.campaignId,
      stage: application.stage,
      profileSnapshot: {
        ...application.profileSnapshot,
        // Interviewers do not receive private compensation expectations
        salaryExpectation: undefined,
      },
      // Interviewer sees only their own submitted feedback
      interviewFeedback: application.interviewFeedback.filter(
        (f) => f.reviewerUserId === viewer.userId
      ),
    };
  }

  return application;
}
