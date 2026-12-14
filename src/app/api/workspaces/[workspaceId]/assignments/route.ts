import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import ResourceAssignment from "@/models/ResourceAssignment";
import User from "@/models/User";
import {
  RESOURCE_TYPES,
  WORKSPACE_TYPES,
  type ResourceType,
  type WorkspaceType,
} from "@/lib/workspaceRbac";
import {
  recordAuditEvent,
  requireWorkspacePermission,
  WorkspaceAuthError,
} from "@/lib/workspaceAuthz";

function parseWorkspaceType(raw: string | null): WorkspaceType {
  return raw && (WORKSPACE_TYPES as readonly string[]).includes(raw)
    ? (raw as WorkspaceType)
    : "venture";
}

/** GET /api/workspaces/[workspaceId]/assignments?workspaceType=venture|org */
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
      auditAction: "assignments:read",
    });

    const isAdminOrOwner =
      authz.membership.role === "owner" || authz.membership.role === "admin";
    const filter: Record<string, unknown> = { workspaceType, workspaceId };
    if (!isAdminOrOwner) {
      filter.userId = session.id;
    }

    const docs = await ResourceAssignment.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean<Array<Record<string, unknown>>>();

    const userIds = Array.from(new Set(docs.map((d) => String(d.userId))));
    const users = await User.find({ _id: { $in: userIds } })
      .select("name email")
      .lean<Array<{ _id: unknown; name?: string; email?: string }>>();
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const assignments = docs.map((d) => {
      const u = userMap.get(String(d.userId));
      return {
        id: String(d._id),
        userId: String(d.userId),
        userName: u?.name || "Member",
        userEmail: u?.email || "",
        resourceType: String(d.resourceType),
        resourceId: String(d.resourceId),
        resourceLabel: String(d.resourceLabel || ""),
        accessLevel: String(d.accessLevel || "read"),
        status: String(d.status),
        expiresAt: d.expiresAt ?? null,
      };
    });

    return NextResponse.json({ assignments });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/** POST /api/workspaces/[workspaceId]/assignments — assign a user to a project, campaign, interview, cohort, or dashboard */
export async function POST(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { workspaceId } = await context.params;
    const body = await req.json();
    const workspaceType = parseWorkspaceType(body.workspaceType);

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "members:assign_role",
      auditAction: "assignments:create",
    });

    const targetUserId = String(body.targetUserId ?? "").trim();
    const resourceType = String(body.resourceType ?? "") as ResourceType;
    const resourceId = String(body.resourceId ?? "").trim();
    const resourceLabel = String(body.resourceLabel ?? "").trim().slice(0, 120);
    const accessLevel = ["read", "comment", "review", "manage"].includes(String(body.accessLevel))
      ? String(body.accessLevel)
      : "read";

    if (!targetUserId || !RESOURCE_TYPES.includes(resourceType) || !resourceId) {
      return NextResponse.json(
        { message: "targetUserId, valid resourceType, and resourceId are required." },
        { status: 400 }
      );
    }

    await dbConnect();
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    const saved = await ResourceAssignment.findOneAndUpdate(
      { workspaceType, workspaceId, userId: targetUserId, resourceType, resourceId },
      {
        $set: {
          resourceLabel: resourceLabel || `${resourceType}:${resourceId}`,
          accessLevel,
          status: "active",
          expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null,
          assignedBy: session.id,
          revokedAt: null,
          revokedBy: null,
        },
      },
      { upsert: true, new: true }
    );

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      targetUserId,
      action: "assignments:granted",
      resourceType,
      resourceId,
      metadata: { accessLevel, expiresAt: saved.expiresAt },
    });

    return NextResponse.json({ ok: true, id: String(saved._id) }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not create assignment";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}

/** DELETE /api/workspaces/[workspaceId]/assignments?workspaceType=venture&assignmentId=... */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { workspaceId } = await context.params;
    const { searchParams } = new URL(req.url);
    const workspaceType = parseWorkspaceType(searchParams.get("workspaceType"));
    const assignmentId = String(searchParams.get("assignmentId") ?? "").trim();

    if (!assignmentId) {
      return NextResponse.json({ message: "assignmentId is required." }, { status: 400 });
    }

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "members:assign_role",
      auditAction: "assignments:revoke",
    });

    await dbConnect();
    const revoked = await ResourceAssignment.findOneAndUpdate(
      { _id: assignmentId, workspaceType, workspaceId },
      { $set: { status: "revoked", revokedAt: new Date(), revokedBy: session.id } },
      { new: true }
    );

    if (!revoked) {
      return NextResponse.json({ message: "Assignment not found." }, { status: 404 });
    }

    await recordAuditEvent({
      workspaceType,
      workspaceId,
      actorUserId: session.id,
      targetUserId: String(revoked.userId),
      action: "assignments:revoked",
      resourceType: String(revoked.resourceType),
      resourceId: String(revoked.resourceId),
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Could not revoke assignment";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
