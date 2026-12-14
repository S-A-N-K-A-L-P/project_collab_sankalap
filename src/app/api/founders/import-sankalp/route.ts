import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import Project from "@/models/Project";
import GitRepo from "@/models/GitRepo";

/**
 * GET /api/founders/import-sankalp
 * Pulls verified S.A.N.K.A.L.P. shipped projects & synced GitHub repositories
 * so builders can attach verified proof-of-work blocks to their Founder Dossier in one tap.
 */
export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    await dbConnect();

    const [projects, repos] = await Promise.all([
      Project.find({
        $or: [{ lead: session.id }, { members: session.id }],
      })
        .select("title description status liveUrl githubRepo techStack version completedAt")
        .limit(12)
        .lean(),
      GitRepo.find({ userId: session.id })
        .select("repoName owner repoUrl stats")
        .limit(8)
        .lean(),
    ]);

    const cards = [
      ...projects.map((p) => ({
        id: `sankalp-${String(p._id)}`,
        title: String(p.title || "S.A.N.K.A.L.P. Project"),
        metric: p.status === "completed" ? `Shipped ${p.version || "v1.0"}` : `Active Build`,
        description: String(p.description || "").slice(0, 220),
        url: String(p.liveUrl || p.githubRepo || ""),
        verified: true,
        source: "sankalp",
      })),
      ...repos.map((r) => {
        const stats = (r.stats as { commits?: number; stars?: number } | undefined) || {};
        const repoTitle =
          r.owner && r.repoName
            ? `${r.owner}/${r.repoName}`
            : String(r.repoName || "GitHub Repository");
        return {
          id: `git-${String(r._id)}`,
          title: repoTitle,
          metric: `${stats.commits ?? 0} commits · ★ ${stats.stars ?? 0}`,
          description: "Verified repository synced through S.A.N.K.A.L.P. / Syncro Git.",
          url: String(r.repoUrl || ""),
          verified: true,
          source: "github",
        };
      }),
    ];

    return NextResponse.json({ cards });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}
