import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import AuditEvent from "@/models/AuditEvent";
import User from "@/models/User";
import { WORKSPACE_TYPES, type WorkspaceType } from "@/lib/workspaceRbac";
import { requireWorkspacePermission, WorkspaceAuthError } from "@/lib/workspaceAuthz";

/** GET /api/workspaces/[workspaceId]/audit?workspaceType=venture|org */
export async function GET(
  req: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const session = await requireFounderSession(req);
    const { workspaceId } = await context.params;
    const { searchParams } = new URL(req.url);
    const rawType = searchParams.get("workspaceType");
    const workspaceType: WorkspaceType =
      rawType && (WORKSPACE_TYPES as readonly string[]).includes(rawType)
        ? (rawType as WorkspaceType)
        : "venture";

    await requireWorkspacePermission({
      actorUserId: session.id,
      workspaceType,
      workspaceId,
      requiredPermission: "governance:read_audit",
      auditAction: "governance:read_audit",
    });

    await dbConnect();
    const events = await AuditEvent.find({ workspaceType, workspaceId })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean<Array<Record<string, unknown>>>();

    const userIds = Array.from(
      new Set(
        events
          .flatMap((e) => [e.actorUserId, e.targetUserId])
          .filter(Boolean)
          .map(String)
      )
    );
    const users = await User.find({ _id: { $in: userIds } })
      .select("name email")
      .lean<Array<{ _id: unknown; name?: string; email?: string }>>();
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    const formatted = events.map((e) => {
      const actor = userMap.get(String(e.actorUserId));
      const target = e.targetUserId ? userMap.get(String(e.targetUserId)) : null;
      return {
        id: String(e._id),
        action: String(e.action),
        resourceType: String(e.resourceType),
        resourceId: String(e.resourceId || ""),
        outcome: String(e.outcome || "allowed"),
        reason: String(e.reason || ""),
        actorName: actor?.name || "Member",
        targetName: target?.name || null,
        metadata: e.metadata ?? {},
        createdAt: e.createdAt,
      };
    });

    return NextResponse.json({ events: formatted });
  } catch (error: unknown) {
    if (error instanceof WorkspaceAuthError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}
