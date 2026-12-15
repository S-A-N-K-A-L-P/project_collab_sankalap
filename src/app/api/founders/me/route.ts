import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import FounderProfile from "@/models/FounderProfile";
import User from "@/models/User";
import { computeProfileStrength } from "@/lib/founderMatching";
import { ensureHydratedFounderProfileForUser } from "@/lib/founderBackfill";

async function ensureFounderProfile(userId: string) {
  const profile = await ensureHydratedFounderProfileForUser(userId);
  if (!profile) {
    throw new Error("User account not found");
  }
  return profile;
}

export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    await dbConnect();
    const profile = await ensureFounderProfile(session.id);

    return NextResponse.json({
      profile,
      email: session.email,
      role: session.role,
      isPro: session.isPro,
      capabilities: session.capabilities,
      profileStrength: computeProfileStrength(profile),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    await dbConnect();
    const profile = await ensureFounderProfile(session.id);

    // RBAC quota enforcement for Employer Domain Shield (Stealth Mode)
    if (Array.isArray(body.stealthDomains)) {
      const cleanedDomains = Array.from(
        new Set(
          body.stealthDomains
            .map((d: unknown) => String(d ?? "").trim().toLowerCase())
            .filter((d: string) => d.includes(".") && d.length >= 4)
        )
      );
      const limit = session.capabilities.maxStealthDomains;
      if (limit !== null && cleanedDomains.length > limit) {
        return NextResponse.json(
          {
            message: `${session.capabilities.roleLabel} accounts can shield up to ${limit} work domain(s). Become a SANKALP Member or Founder Pro for more.`,
          },
          { status: 403 }
        );
      }
      body.stealthDomains = cleanedDomains;
    }

    const allowedFields = [
      "fullName",
      "headline",
      "avatarUrl",
      "coverPhotoUrl",
      "galleryPhotos",
      "city",
      "remoteOk",
      "archetype",
      "yearsExperience",
      "primaryVertical",
      "secondaryVerticals",
      "subDomainTags",
      "startupName",
      "thesis",
      "stage",
      "commitment",
      "lookingForRoles",
      "lookingForNote",
      "equityRange",
      "tractionCards",
      "experience",
      "education",
      "skills",
      "linkedinUrl",
      "githubUrl",
      "websiteUrl",
      "pitchNote",
      "stealthDomains",
      "themeId",
      "isListed",
    ] as const;

    for (const key of allowedFields) {
      if (key in body) {
        profile.set(key, body[key]);
      }
    }

    if (typeof body.handle === "string") {
      const clean = body.handle.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
      if (clean.length >= 3 && clean.length <= 30 && clean !== profile.handle) {
        const clash = await FounderProfile.findOne({ handle: clean, _id: { $ne: profile._id } }).lean();
        if (clash) {
          return NextResponse.json({ message: "That handle is already taken." }, { status: 409 });
        }
        profile.handle = clean;
      }
    }

    await profile.save();
    if (typeof body.avatarUrl === "string") {
      await User.findByIdAndUpdate(session.id, { $set: { avatar: body.avatarUrl } }).catch(
        () => null
      );
    }
    return NextResponse.json({
      profile,
      capabilities: session.capabilities,
      profileStrength: computeProfileStrength(profile),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 400 }
    );
  }
}
