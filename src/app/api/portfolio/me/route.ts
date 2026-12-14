import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import Portfolio from "@/models/Portfolio";
import Project from "@/models/Project";
import User from "@/models/User";
import { defaultSections, normalizeSections } from "@/components/portfolio/sections";
import { snapshotPublishable } from "@/components/portfolio/publish";
import { PORTFOLIO_VISIBILITIES, type PortfolioVisibility } from "@/lib/workspaceRbac";
import { recordAuditEvent, resolvePortfolioVisibility } from "@/lib/workspaceAuthz";

async function getOrCreate(userId: string) {
  let pf = await Portfolio.findOne({ userId });
  if (!pf) {
    // New portfolio drafts ALWAYS start private until explicitly published by the owner
    pf = await Portfolio.create({
      userId,
      isPublished: false,
      visibility: "private",
      sections: defaultSections(),
    });
  }
  // Migrate legacy/empty sections into the new content-bearing shape.
  const normalized = normalizeSections(pf.toObject());
  const isLegacy = !pf.sections?.length || !(pf.sections[0] as any)?.type;
  if (isLegacy) {
    pf.sections = normalized as any;
  }
  if (!pf.visibility) {
    pf.visibility = resolvePortfolioVisibility(pf.toObject());
  }
  if (pf.isModified()) await pf.save();
  return pf;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = (session.user as any).id;
    await dbConnect();

    const pf = await getOrCreate(userId);
    const user = await User.findById(userId)
      .select("name avatar bio location skills github techStackPreference handle")
      .lean();

    // Projects the user can feature (completed first, then active they lead/are in)
    const projects = await Project.find({ $or: [{ lead: userId }, { members: userId }] })
      .select("title description coverImage liveUrl githubRepo techStack version status")
      .sort({ completedAt: -1, updatedAt: -1 })
      .lean();

    return NextResponse.json({
      portfolio: JSON.parse(JSON.stringify(pf)),
      user: JSON.parse(JSON.stringify(user)),
      availableProjects: JSON.parse(JSON.stringify(projects)),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

const ALLOWED = new Set([
  "isPublished", "visibility", "allowedViewerUserIds", "allowedWorkspaceIds",
  "heavy3d", "themeId", "accent", "accent2", "bgOverride",
  "threeOverride", "card", "sectionAnim", "projectCardStyle", "projectCardAnim",
  "headline", "tagline",
  "aboutLong", "sections", "featuredProjectIds", "experience", "links", "seo",
]);

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = (session.user as any).id;
    await dbConnect();

    const body = await req.json();

    // Load → modify → save, with markModified for the Mixed `sections` content.
    // (findOneAndUpdate($set) does not reliably persist deep Mixed changes.)
    let pf = await Portfolio.findOne({ userId });
    if (!pf) {
      pf = new Portfolio({
        userId,
        isPublished: false,
        visibility: "private",
        sections: defaultSections(),
      });
    }

    const prevVisibility = resolvePortfolioVisibility(pf.toObject());

    for (const [k, v] of Object.entries(body)) {
      if (!ALLOWED.has(k)) continue;
      if (k === "visibility") {
        if ((PORTFOLIO_VISIBILITIES as readonly string[]).includes(String(v))) {
          pf.visibility = v as PortfolioVisibility;
          pf.isPublished = v !== "private";
        }
        continue;
      }
      if (k === "isPublished" && !("visibility" in body)) {
        pf.isPublished = Boolean(v);
        pf.visibility = v
          ? pf.visibility && pf.visibility !== "private"
            ? pf.visibility
            : "public"
          : "private";
        continue;
      }
      (pf as any)[k] = v;
      if (k === "sections") pf.markModified("sections");
    }

    await pf.save();
    const nextVisibility = resolvePortfolioVisibility(pf.toObject());
    if (nextVisibility !== prevVisibility) {
      await recordAuditEvent({
        workspaceType: "account",
        actorUserId: userId,
        action: "portfolio:visibility_changed",
        resourceType: "portfolio",
        resourceId: String(pf._id),
        metadata: { from: prevVisibility, to: nextVisibility },
      });
    }

    return NextResponse.json({ ok: true, portfolio: JSON.parse(JSON.stringify(pf)) });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Publish: explicitly snapshot the current draft into `published` and set visibility.
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const userId = (session.user as any).id;
    await dbConnect();

    let requestedVisibility: PortfolioVisibility | null = null;
    try {
      const body = await req.json();
      if (
        body?.visibility &&
        (PORTFOLIO_VISIBILITIES as readonly string[]).includes(String(body.visibility))
      ) {
        requestedVisibility = body.visibility as PortfolioVisibility;
      }
    } catch {
      // Optional JSON body
    }

    const pf = await getOrCreate(userId);
    const currentVis = resolvePortfolioVisibility(pf.toObject());
    const nextVis: PortfolioVisibility =
      requestedVisibility ?? (currentVis === "private" ? "public" : currentVis);

    pf.visibility = nextVis;
    pf.isPublished = nextVis !== "private";
    pf.published = snapshotPublishable(pf.toObject());
    pf.markModified("published");
    pf.lastPublishedAt = new Date();
    await pf.save();

    await recordAuditEvent({
      workspaceType: "account",
      actorUserId: userId,
      action: "portfolio:publish",
      resourceType: "portfolio",
      resourceId: String(pf._id),
      metadata: { visibility: nextVis },
    });

    return NextResponse.json({
      ok: true,
      visibility: pf.visibility,
      isPublished: pf.isPublished,
      published: pf.published,
      lastPublishedAt: pf.lastPublishedAt,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
