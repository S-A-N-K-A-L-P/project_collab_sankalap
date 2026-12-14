import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import WorkspaceMembership from "@/models/WorkspaceMembership";
import ResourceAssignment from "@/models/ResourceAssignment";
import User from "@/models/User";
import {
  canModifyMembershipRole,
  PERMISSIONS,
  resolveEffectivePermissions,
  WORKSPACE_ROLES,
  WORKSPACE_TYPES,
  type PermissionKey,
  type WorkspaceRole,
  type WorkspaceType,
} from "@/lib/workspaceRbac";
import {
  loadLiveMembership,
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

function parseWorkspaceType(raw: string | null): WorkspaceType {
  return raw && (WORKSPACE_TYPES as readonly string[]).includes(raw)
    ? (raw as WorkspaceType)
    : "venture";
}

function sanitizePerms(list: unknown): PermissionKey[] {
  if (!Array.isArray(list)) return [];
  return Array.from(
    new Set(
      list
        .map((x) => String(x))
        .filter((x): x is PermissionKey => (PERMISSIONS as readonly string[]).includes(x))
    )
  );
}

/** GET /api/workspaces/[workspaceId]/members?workspaceType=venture|org */
export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { workspaceId } = await context.params;
    const { searchParams } = new URL(req.url);
    const workspaceType = parseWorkspaceType(searchParams.get("workspaceType"));

    const authz = await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "members:read",
      auditAction: "members:read",
    });

    const docs = await WorkspaceMembership.find({ workspaceType, workspaceId })
      .sort({ createdAt: 1 })
      .lean<Array<Record<string, unknown>>>();

    const userIds = docs.map((d) => d.userId);
    const users = await User.find({ _id: { $in: userIds } })
      .select("name email handle")
      .lean<Array<{ _id: unknown; name?: string; email?: string; handle?: string }>>();
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const members = docs.map((d) => {
      const u = userMap.get(String(d.userId));
      const role = String(d.role) as WorkspaceRole;
      const extraPermissions = (d.extraPermissions ?? []) as PermissionKey[];
      const deniedPermissions = (d.deniedPermissions ?? []) as PermissionKey[];
      return {
        membershipId: String(d._id),
        userId: String(d.userId),
        name: u?.name || "Member",
        email: u?.email || "",
        handle: u?.handle || "",
        role,
        extraPermissions,
        deniedPermissions,
        effectivePermissions: resolveEffectivePermissions({
          userId: String(d.userId),
          workspaceType,
          workspaceId,
          role,
          extraPermissions,
          deniedPermissions,
          status: (d.status as "active") || "active",
        }),
        status: String(d.status),
        expiresAt: d.expiresAt ?? null,
        revokedAt: d.revokedAt ?? null,
      };
    });

    return NextResponse.json({
      actorRole: authz.membership.role,
      actorPermissions: authz.effectivePermissions,
      members,
    });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/** POST /api/workspaces/[workspaceId]/members — invite/assign member with scoped role + additive permissions */
export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { workspaceId } = await context.params;
    const body = await req.json();
    const workspaceType = parseWorkspaceType(body.workspaceType);

    const authz = await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "members:invite",
      auditAction: "members:invite",
    });

    const role = String(body.role ?? "member") as WorkspaceRole;
    if (!WORKSPACE_ROLES.includes(role)) {
      return NextResponse.json({ message: "Invalid workspace role." }, { status: 400 });
    }
    const extraPermissions = sanitizePerms(body.extraPermissions);

    await dbConnect();
    const email = String(body.email ?? "").trim().toLowerCase();
    const targetUser = email
      ? await User.findOne({ email }).select("_id name email").lean<{ _id: unknown; name?: string } | null>()
      : body.userId
        ? await User.findById(body.userId).select("_id name email").lean<{ _id: unknown; name?: string } | null>()
        : null;

    if (!targetUser) {
      return NextResponse.json(
        { message: "No S.A.N.K.A.L.P. account found for that email address." },
        { status: 404 }
      );
    }

    const targetUserId = String(targetUser._id);
    const existing = await loadLiveMembership(targetUserId, workspaceType, workspaceId);

    const roleGuard = canModifyMembershipRole({
      actorMembership: authz.membership,
      targetUserId,
      currentTargetRole: existing?.role ?? null,
      nextRole: role,
      nextExtraPermissions: extraPermissions,
    });
    if (!roleGuard.allowed) {
      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        targetUserId,
        action: "members:invite",
        resourceType: "membership",
        outcome: "denied",
        reason: roleGuard.reason,
        metadata: { requestedRole: role, extraPermissions },
      });
      return NextResponse.json({ message: roleGuard.reason }, { status: 403 });
    }

    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    const saved = await WorkspaceMembership.findOneAndUpdate(
      { userId: targetUserId, workspaceType, workspaceId },
      {
        $set: {
          role,
          extraPermissions,
          status: "active",
          expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null,
          revokedAt: null,
          revokedBy: null,
          updatedBy: session.id,
        },
      },
      { upsert: true, new: true }
    );

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      targetUserId,
      action: "members:invited",
      resourceType: "membership",
      resourceId: String(saved._id),
      metadata: { role, extraPermissions, expiresAt: saved.expiresAt },
    });

    return NextResponse.json({ ok: true, membershipId: String(saved._id) }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not invite member";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}

/** PATCH /api/workspaces/[workspaceId]/members — update role or additive permissions (anti-self-promotion enforced) */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { workspaceId } = await context.params;
    const body = await req.json();
    const workspaceType = parseWorkspaceType(body.workspaceType);

    const authz = await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "members:assign_role",
      auditAction: "members:assign_role",
    });

    const targetUserId = String(body.targetUserId ?? "").trim();
    const nextRole = String(body.role ?? "") as WorkspaceRole;
    if (!targetUserId || !WORKSPACE_ROLES.includes(nextRole)) {
      return NextResponse.json({ message: "Valid targetUserId and role are required." }, { status: 400 });
    }
    const nextExtraPermissions = sanitizePerms(body.extraPermissions);

    const currentTarget = await loadLiveMembership(targetUserId, workspaceType, workspaceId);
    if (!currentTarget) {
      return NextResponse.json({ message: "Target membership not found." }, { status: 404 });
    }

    const guard = canModifyMembershipRole({
      actorMembership: authz.membership,
      targetUserId,
      currentTargetRole: currentTarget.role,
      nextRole,
      nextExtraPermissions,
    });
    if (!guard.allowed) {
      await recordAuditEvent({
        workspaceType,
        workspaceId,
        actorUserId: session.id,
        targetUserId,
        action: "members:assign_role",
        resourceType: "membership",
        outcome: "denied",
        reason: guard.reason,
        metadata: { fromRole: currentTarget.role, nextRole, nextExtraPermissions },
      });
      return NextResponse.json({ message: guard.reason }, { status: 403 });
    }

    const updated = await WorkspaceMembership.findOneAndUpdate(
      { userId: targetUserId, workspaceType, workspaceId },
      {
        $set: {
          role: nextRole,
          extraPermissions: nextExtraPermissions,
          updatedBy: session.id,
        },
      },
      { new: true }
    );

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      targetUserId,
      action: "members:role_updated",
      resourceType: "membership",
      resourceId: updated ? String(updated._id) : "",
      metadata: { fromRole: currentTarget.role, toRole: nextRole, extraPermissions: nextExtraPermissions },
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not update role";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}

/**
 * DELETE /api/workspaces/[workspaceId]/members?workspaceType=venture&targetUserId=...
 * Immediately revokes workspace membership AND all active resource assignments
 * so active sessions lose access on the very next request.
 */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { workspaceId } = await context.params;
    const { searchParams } = new URL(req.url);
    const workspaceType = parseWorkspaceType(searchParams.get("workspaceType"));
    const targetUserId = String(searchParams.get("targetUserId") ?? "").trim();

    if (!targetUserId) {
      return NextResponse.json({ message: "targetUserId is required." }, { status: 400 });
    }

    const authz = await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "members:remove",
      auditAction: "members:remove",
    });

    const currentTarget = await loadLiveMembership(targetUserId, workspaceType, workspaceId);
    if (!currentTarget) {
      return NextResponse.json({ message: "Membership not found." }, { status: 404 });
    }
    if (
      authz.membership.role !== "owner" &&
      (currentTarget.role === "owner" || currentTarget.role === "admin")
    ) {
      return NextResponse.json(
        { message: "Only a workspace Owner can revoke an Owner or Admin." },
        { status: 403 }
      );
    }
    if (targetUserId === session.id && currentTarget.role === "owner") {
      return NextResponse.json(
        { message: "Transfer workspace ownership before removing yourself as Owner." },
        { status: 400 }
      );
    }

    const now = new Date();
    await Promise.all([
      WorkspaceMembership.findOneAndUpdate(
        { userId: targetUserId, workspaceType, workspaceId },
        {
          $set: {
            status: "revoked",
            revokedAt: now,
            revokedBy: session.id,
            updatedBy: session.id,
          },
        }
      ),
      ResourceAssignment.updateMany(
        { userId: targetUserId, workspaceType, workspaceId, status: "active" },
        {
          $set: {
            status: "revoked",
            revokedAt: now,
            revokedBy: session.id,
          },
        }
      ),
    ]);

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      targetUserId,
      action: "members:revoked",
      resourceType: "membership",
      metadata: { previousRole: currentTarget.role, immediateRevocation: true },
    });

    return NextResponse.json({ ok: true, revokedAt: now.toISOString() });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not revoke member";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
