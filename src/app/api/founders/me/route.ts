import { NextResponse } from "next/server";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import { getMobileSession } from "@/lib/mobileAuth";
import User from "@/models/User";
import FounderProfile from "@/models/FounderProfile";
import { computeProfileStrength } from "@/lib/founderMatching";

async function ensureFounderProfile(userId: string) {
  let profile = await FounderProfile.findOne({ userId });
  if (profile) return profile;

  const user = await User.findById(userId).lean<{
    name?: string;
    handle?: string;
    avatar?: string;
    location?: string;
    bio?: string;
    skills?: string[];
    github?: string;
  }>();
  const baseHandle = (user?.handle || (user?.name || "founder").toLowerCase().replace(/[^a-z0-9]+/g, "-"))
    .replace(/^-+|-+$/g, "")
    .slice(0, 22);
  const handle = `${baseHandle || "founder"}-${crypto.randomBytes(2).toString("hex")}`;

  profile = await FounderProfile.create({
    userId,
    handle,
    fullName: user?.name || "Founder",
    headline: "Building something enduring",
    avatarUrl: user?.avatar || "",
    city: user?.location || "Bengaluru",
    thesis: user?.bio || "",
    skills: user?.skills || [],
    githubUrl: user?.github || "",
    verifiedSources: {
      github: Boolean(user?.github),
      sankalpVerified: true,
    },
  });
  return profile;
}

export async function GET(req: Request) {
  try {
    const session = getMobileSession(req);
    await dbConnect();
    const profile = await ensureFounderProfile(session.id);
    const user = await User.findById(session.id).select("email isPro proSince").lean<{
      email?: string;
      isPro?: boolean;
      proSince?: Date | null;
    }>();

    return NextResponse.json({
      profile,
      email: user?.email ?? session.email,
      isPro: Boolean(user?.isPro),
      profileStrength: computeProfileStrength(profile),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

export async function PUT(req: Request) {
  try {
    const session = getMobileSession(req);
    const body = await req.json();
    await dbConnect();
    const profile = await ensureFounderProfile(session.id);

    const allowedFields = [
      "fullName",
      "headline",
      "avatarUrl",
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
    return NextResponse.json({
      profile,
      profileStrength: computeProfileStrength(profile),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Update failed";
    return NextResponse.json({ message: msg }, { status: msg.includes("Authorization") ? 401 : 400 });
  }
}
