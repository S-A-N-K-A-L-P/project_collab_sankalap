import { NextResponse } from "next/server";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import Venture from "@/models/Venture";
import Org from "@/models/Org";
import OrgMember from "@/models/OrgMember";
import WorkspaceMembership from "@/models/WorkspaceMembership";
import ResourceAssignment from "@/models/ResourceAssignment";
import { resolveEffectivePermissions, type WorkspaceRole } from "@/lib/workspaceRbac";
import { recordAuditEvent } from "@/lib/workspaceAuthz";

interface LeanMembershipRow {
  _id: unknown;
  workspaceType: "org" | "venture";
  workspaceId: unknown;
  role: WorkspaceRole;
  extraPermissions?: string[];
  deniedPermissions?: string[];
  status: string;
  expiresAt?: Date | null;
  revokedAt?: Date | null;
}

/**
 * GET /api/workspaces
 * Returns all Organizations & Ventures where the user has an ACTIVE scoped membership,
 * along with their exact role, additive permissions, effective permissions, and active resource assignments.
 */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    await dbConnect();

    const now = new Date();
    const [memberships, legacyOrgMembers, myAssignments] = await Promise.all([
      WorkspaceMembership.find({
        userId: session.id,
        status: "active",
        revokedAt: null,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      }).lean<LeanMembershipRow[]>(),
      OrgMember.find({ userId: session.id, status: "active" }).lean<
        Array<{ orgId: unknown; role: string }>
      >(),
      ResourceAssignment.find({
        userId: session.id,
        status: "active",
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      }).lean<Array<Record<string, unknown>>>(),
    ]);

    const seenOrgIds = new Set(
      memberships
        .filter((m) => m.workspaceType === "org")
        .map((m) => String(m.workspaceId))
    );

    // Bridge any existing OrgMembers not yet mirrored into WorkspaceMembership
    const bridgedOrgMemberships: LeanMembershipRow[] = [];
    for (const om of legacyOrgMembers) {
      const oid = String(om.orgId);
      if (seenOrgIds.has(oid)) continue;
      seenOrgIds.add(oid);
      const role: WorkspaceRole =
        om.role === "owner"
          ? "owner"
          : om.role === "admin"
            ? "admin"
            : om.role === "observer"
              ? "guest"
              : "member";
      bridgedOrgMemberships.push({
        _id: `legacy-${oid}`,
        workspaceType: "org",
        workspaceId: om.orgId,
        role,
        extraPermissions: [],
        deniedPermissions: [],
        status: "active",
      });
    }

    const allMemberships = [...memberships, ...bridgedOrgMemberships];
    const orgIds = allMemberships
      .filter((m) => m.workspaceType === "org")
      .map((m) => m.workspaceId);
    const ventureIds = allMemberships
      .filter((m) => m.workspaceType === "venture")
      .map((m) => m.workspaceId);

    const [orgs, ventures] = await Promise.all([
      orgIds.length
        ? Org.find({ _id: { $in: orgIds } })
            .select("name slug description type")
            .lean<Array<{ _id: unknown; name: string; slug: string; description?: string; type?: string }>>()
        : [],
      ventureIds.length
        ? Venture.find({ _id: { $in: ventureIds }, status: "active" })
            .select("name slug primaryVertical stage summary")
            .lean<
              Array<{
                _id: unknown;
                name: string;
                slug: string;
                primaryVertical?: string;
                stage?: string;
                summary?: string;
              }>
            >()
        : [],
    ]);

    const orgMap = new Map(orgs.map((o) => [String(o._id), o]));
    const ventureMap = new Map(ventures.map((v) => [String(v._id), v]));

    const workspaces = allMemberships
      .map((m) => {
        const wid = String(m.workspaceId);
        const meta = m.workspaceType === "org" ? orgMap.get(wid) : ventureMap.get(wid);
        if (!meta) return null;
        const effectivePermissions = resolveEffectivePermissions({
          userId: session.id,
          workspaceType: m.workspaceType,
          workspaceId: wid,
          role: m.role,
          extraPermissions: (m.extraPermissions ?? []) as never[],
          deniedPermissions: (m.deniedPermissions ?? []) as never[],
          status: "active",
        });
        const assignments = myAssignments
          .filter((a) => String(a.workspaceId) === wid)
          .map((a) => ({
            id: String(a._id),
            resourceType: String(a.resourceType),
            resourceId: String(a.resourceId),
            resourceLabel: String(a.resourceLabel || ""),
            accessLevel: String(a.accessLevel || "read"),
            expiresAt: a.expiresAt ?? null,
          }));
        return {
          workspaceType: m.workspaceType,
          workspaceId: wid,
          name: meta.name,
          slug: meta.slug,
          subtitle:
            m.workspaceType === "venture"
              ? `${(meta as { primaryVertical?: string }).primaryVertical || "Venture"} · ${(meta as { stage?: string }).stage || "Validating"}`
              : (meta as { type?: string }).type || "Organization",
          role: m.role,
          extraPermissions: m.extraPermissions ?? [],
          effectivePermissions,
          assignments,
        };
      })
      .filter(Boolean);

    return NextResponse.json({ workspaces });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

/**
 * POST /api/workspaces
 * Creates a new Venture workspace and assigns the creator as scoped `owner`.
 * (Activating a Founder card does NOT auto-create or grant access to any existing Venture.)
 */
export async function POST(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { message: "Venture name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }

    await dbConnect();
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    const slug = `${baseSlug || "venture"}-${crypto.randomBytes(2).toString("hex")}`;

    const venture = await Venture.create({
      name,
      slug,
      primaryVertical: String(body.primaryVertical || "AI & SaaS").slice(0, 50),
      stage: String(body.stage || "Validating Problem").slice(0, 50),
      summary: String(body.summary || "").trim().slice(0, 400),
      createdBy: session.id,
      status: "active",
    });

    await WorkspaceMembership.create({
      userId: session.id,
      workspaceType: "venture",
      workspaceId: venture._id,
      role: "owner",
      status: "active",
      updatedBy: session.id,
    });

    await recordAuditEvent({
      workspaceType: "venture",
      workspaceId: String(venture._id),
      actorUserId: session.id,
      action: "venture:created",
      resourceType: "venture",
      resourceId: String(venture._id),
      metadata: { name: venture.name, slug: venture.slug },
    });

    return NextResponse.json({ ok: true, venture: JSON.parse(JSON.stringify(venture)) }, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Could not create venture";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 400 }
    );
  }
}
