import mongoose from "mongoose";
import dbConnect from "@/lib/mongodb";
import WorkspaceMembership from "@/models/WorkspaceMembership";
import ResourceAssignment from "@/models/ResourceAssignment";
import OrgMember from "@/models/OrgMember";
import AuditEvent from "@/models/AuditEvent";
import {
  evaluateWorkspaceAccess,
  type MembershipRecord,
  type PermissionKey,
  type PortfolioVisibility,
  type ResourceAssignmentRecord,
  type ResourceType,
  type WorkspaceRole,
  type WorkspaceType,
} from "./workspaceRbac";

export class WorkspaceAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface LeanMembershipDoc {
  userId: unknown;
  workspaceType: WorkspaceType;
  workspaceId: unknown;
  role: WorkspaceRole;
  extraPermissions?: PermissionKey[];
  deniedPermissions?: PermissionKey[];
  status: "active" | "invited" | "suspended" | "revoked";
  expiresAt?: Date | null;
  revokedAt?: Date | null;
}

interface LeanAssignmentDoc {
  userId: unknown;
  workspaceType: WorkspaceType;
  workspaceId: unknown;
  resourceType: ResourceType;
  resourceId: string;
  status: "active" | "revoked";
  expiresAt?: Date | null;
}

interface LeanLegacyOrgMember {
  userId: unknown;
  orgId: unknown;
  role: string;
  status: string;
}

function mapLegacyOrgRole(role: string): WorkspaceRole {
  switch (role) {
    case "owner":
      return "owner";
    case "admin":
      return "admin";
    case "observer":
      return "guest";
    default:
      return "member";
  }
}

export async function recordAuditEvent(input: {
  workspaceType?: "org" | "venture" | "account";
  workspaceId?: string | null;
  actorUserId: string;
  targetUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome?: "allowed" | "denied";
  reason?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await dbConnect();
    await AuditEvent.create({
      workspaceType: input.workspaceType ?? "account",
      workspaceId:
        input.workspaceId && mongoose.isValidObjectId(input.workspaceId)
          ? input.workspaceId
          : null,
      actorUserId: input.actorUserId,
      targetUserId:
        input.targetUserId && mongoose.isValidObjectId(input.targetUserId)
          ? input.targetUserId
          : null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? "",
      outcome: input.outcome ?? "allowed",
      reason: input.reason ?? "",
      metadata: input.metadata ?? {},
    });
  } catch {
    // Audit write failures must never crash user responses; callers stay fail-closed on authz.
  }
}

/**
 * Loads live workspace membership directly from MongoDB (never cached JWT claims),
 * ensuring immediate revocation takes effect on the very next request.
 */
export async function loadLiveMembership(
  userId: string,
  workspaceType: WorkspaceType,
  workspaceId: string
): Promise<MembershipRecord | null> {
  if (!mongoose.isValidObjectId(workspaceId) || !mongoose.isValidObjectId(userId)) {
    return null;
  }
  await dbConnect();

  const doc = await WorkspaceMembership.findOne({
    userId,
    workspaceType,
    workspaceId,
  }).lean<LeanMembershipDoc | null>();

  if (doc) {
    return {
      userId: String(doc.userId),
      workspaceType: doc.workspaceType,
      workspaceId: String(doc.workspaceId),
      role: doc.role,
      extraPermissions: doc.extraPermissions ?? [],
      deniedPermissions: doc.deniedPermissions ?? [],
      status: doc.status,
      expiresAt: doc.expiresAt ?? null,
      revokedAt: doc.revokedAt ?? null,
    };
  }

  // Seamless read-bridge for existing S.A.N.K.A.L.P. OrgMembers
  if (workspaceType === "org") {
    const legacy = await OrgMember.findOne({
      userId,
      orgId: workspaceId,
    }).lean<LeanLegacyOrgMember | null>();
    if (legacy) {
      return {
        userId: String(legacy.userId),
        workspaceType: "org",
        workspaceId: String(legacy.orgId),
        role: mapLegacyOrgRole(legacy.role),
        extraPermissions: [],
        deniedPermissions: [],
        status:
          legacy.status === "active"
            ? "active"
            : legacy.status === "suspended"
              ? "suspended"
              : "invited",
      };
    }
  }

  return null;
}

/**
 * Backend 5-gate enforcement helper called by workspace API routes on every request.
 */
export async function requireWorkspacePermission(params: {
  actorUserId: string;
  workspaceType: WorkspaceType;
  workspaceId: string;
  requiredPermission: PermissionKey;
  resource?: {
    type: ResourceType;
    id: string;
    workspaceId: string;
    requireAssignment?: boolean;
  };
  auditAction?: string;
}) {
  await dbConnect();
  const membership = await loadLiveMembership(
    params.actorUserId,
    params.workspaceType,
    params.workspaceId
  );

  let assignments: ResourceAssignmentRecord[] = [];
  if (params.resource && membership && membership.status === "active") {
    const rawAssignments = await ResourceAssignment.find({
      userId: params.actorUserId,
      workspaceType: params.workspaceType,
      workspaceId: params.workspaceId,
      status: "active",
    }).lean<LeanAssignmentDoc[]>();

    assignments = rawAssignments.map((a) => ({
      userId: String(a.userId),
      workspaceType: a.workspaceType,
      workspaceId: String(a.workspaceId),
      resourceType: a.resourceType,
      resourceId: a.resourceId,
      status: a.status,
      expiresAt: a.expiresAt ?? null,
    }));
  }

  const decision = evaluateWorkspaceAccess(
    {
      actorUserId: params.actorUserId,
      workspaceType: params.workspaceType,
      workspaceId: params.workspaceId,
      requiredPermission: params.requiredPermission,
      resource: params.resource,
    },
    membership,
    assignments
  );

  if (!decision.allowed) {
    await recordAuditEvent({
      workspaceType: params.workspaceType,
      workspaceId: params.workspaceId,
      actorUserId: params.actorUserId,
      action: params.auditAction || params.requiredPermission,
      resourceType: params.resource?.type || params.workspaceType,
      resourceId: params.resource?.id || params.workspaceId,
      outcome: "denied",
      reason: decision.reason,
    });
    throw new WorkspaceAuthError(403, decision.reason);
  }

  return {
    membership: membership!,
    effectivePermissions: decision.effectivePermissions,
  };
}

export async function listUserActiveWorkspaceIds(userId: string): Promise<string[]> {
  if (!mongoose.isValidObjectId(userId)) return [];
  await dbConnect();
  const now = new Date();

  const [memberships, legacyOrgs] = await Promise.all([
    WorkspaceMembership.find({
      userId,
      status: "active",
      revokedAt: null,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
      .select("workspaceId")
      .lean<Array<{ workspaceId: unknown }>>(),
    OrgMember.find({ userId, status: "active" })
      .select("orgId")
      .lean<Array<{ orgId: unknown }>>(),
  ]);

  const ids = new Set<string>();
  for (const m of memberships) ids.add(String(m.workspaceId));
  for (const o of legacyOrgs) ids.add(String(o.orgId));
  return Array.from(ids);
}

/**
 * Resolves explicit portfolio visibility while preserving backward compatibility
 * for pre-existing portfolios that were already published before the `visibility` field existed.
 */
export function resolvePortfolioVisibility(pf: {
  visibility?: string;
  isPublished?: boolean;
  published?: unknown;
}): PortfolioVisibility {
  if (
    pf.visibility === "private" ||
    pf.visibility === "unlisted" ||
    pf.visibility === "public" ||
    pf.visibility === "restricted"
  ) {
    return pf.visibility;
  }
  return pf.isPublished ? "public" : "private";
}
