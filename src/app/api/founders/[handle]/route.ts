import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import FounderProfile from "@/models/FounderProfile";

/** GET /api/founders/[handle] — Public shareable Founder Dossier endpoint */
export async function GET(
  _req: Request,
  context: { params: Promise<{ handle: string }> }
) {
  try {
    const { handle } = await context.params;
    await dbConnect();
    const profile = await FounderProfile.findOneAndUpdate(
      { handle: handle.toLowerCase().trim(), isListed: true },
      { $inc: { dossierViews: 1 } },
      { new: true }
    )
      .select("-stealthDomains")
      .lean();

    if (!profile) {
      return NextResponse.json({ message: "Founder dossier not found." }, { status: 404 });
    }
    return NextResponse.json({ profile });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load dossier";
    return NextResponse.json({ message: msg }, { status: 500 });
  }
}
