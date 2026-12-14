import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import FounderProfile from "@/models/FounderProfile";
import { repairAndBackfillAllFounderProfiles } from "@/lib/founderBackfill";

/** GET /api/founders/[handle] — Public shareable Founder Dossier endpoint */
export async function GET(
  _req: Request,
  context: { params: Promise<{ handle: string }> }
) {
  try {
    const { handle } = await context.params;
    const normalized = handle.toLowerCase().trim();
    await dbConnect();
    let profile = await FounderProfile.findOneAndUpdate(
      { handle: normalized, isListed: true },
      { $inc: { dossierViews: 1 } },
      { new: true }
    )
      .select("-stealthDomains")
      .lean();

    if (!profile) {
      await repairAndBackfillAllFounderProfiles();
      profile = await FounderProfile.findOneAndUpdate(
        { handle: normalized, isListed: true },
        { $inc: { dossierViews: 1 } },
        { new: true }
      )
        .select("-stealthDomains")
        .lean();
    }

    if (!profile) {
      return NextResponse.json({ message: "Founder dossier not found." }, { status: 404 });
    }
    return NextResponse.json({ profile });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load dossier";
    return NextResponse.json({ message: msg }, { status: 500 });
  }
}
