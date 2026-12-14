import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import Portfolio from "@/models/Portfolio";
import Project from "@/models/Project";
import User from "@/models/User";
import { canViewPortfolio, sanitizePublicPortfolioPayload } from "@/lib/workspaceRbac";
import { listUserActiveWorkspaceIds, resolvePortfolioVisibility } from "@/lib/workspaceAuthz";

/** Public fetch by handle (or _id fallback). Enforces private | unlisted | public | restricted visibility. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ handle: string }> }
) {
  try {
    await dbConnect();
    const { handle } = await params;

    // Resolve user by handle, or by _id as a fallback (never selecting private contact fields)
    let user = await User.findOne({ handle: handle.toLowerCase() })
      .select("name avatar bio location skills github techStackPreference handle")
      .lean();

    if (!user && mongoose.isValidObjectId(handle)) {
      user = await User.findById(handle)
        .select("name avatar bio location skills github techStackPreference handle")
        .lean();
    }

    if (!user) {
      return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
    }

    const pf: any = await Portfolio.findOne({ userId: (user as any)._id }).lean();
    if (!pf) {
      return NextResponse.json({ error: "This portfolio isn't published yet." }, { status: 404 });
    }

    const visibility = resolvePortfolioVisibility(pf);
    const session = await getServerSession(authOptions);
    const viewerUserId = (session?.user as any)?.id ? String((session!.user as any).id) : null;
    const viewerWorkspaces =
      visibility === "restricted" && viewerUserId
        ? await listUserActiveWorkspaceIds(viewerUserId)
        : [];

    const decision = canViewPortfolio({
      visibility,
      ownerUserId: String((user as any)._id),
      viewerUserId,
      allowedViewerUserIds: (pf.allowedViewerUserIds || []).map(String),
      allowedWorkspaceIds: (pf.allowedWorkspaceIds || []).map(String),
      viewerActiveWorkspaceIds: viewerWorkspaces,
    });

    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason }, { status: 404 });
    }

    // Serve the published snapshot; fall back to draft only for owner or legacy un-migrated public docs
    const pub = pf.published && Object.keys(pf.published).length ? pf.published : null;
    const view = pub || pf;

    // Featured projects (ordered) or fall back to the user's completed projects
    const featuredIds = (view as any).featuredProjectIds || [];
    let projects: any[] = [];
    if (featuredIds.length) {
      const found = await Project.find({ _id: { $in: featuredIds } })
        .select("title description coverImage liveUrl githubRepo techStack version status")
        .lean();
      const byId = new Map(found.map((p: any) => [p._id.toString(), p]));
      projects = featuredIds.map((id: any) => byId.get(id.toString())).filter(Boolean);
    } else {
      projects = await Project.find({
        $or: [{ lead: (user as any)._id }, { members: (user as any)._id }],
        status: "completed",
      })
        .select("title description coverImage liveUrl githubRepo techStack version status")
        .sort({ completedAt: -1 })
        .limit(6)
        .lean();
    }

    // increment views (fire-and-forget)
    Portfolio.updateOne({ _id: pf._id }, { $inc: { views: 1 } }).catch(() => null);

    // Explicitly sanitize payload so private resumes, salaries, contact details, hiring or BI metrics never leak
    const safePortfolio = sanitizePublicPortfolioPayload(
      JSON.parse(JSON.stringify({ ...pf, ...(pub || {}), visibility }))
    );
    const safeUser = sanitizePublicPortfolioPayload(JSON.parse(JSON.stringify(user)));

    return NextResponse.json({
      portfolio: safePortfolio,
      user: safeUser,
      projects: JSON.parse(JSON.stringify(projects)),
      visibility,
      indexable: decision.indexable,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
