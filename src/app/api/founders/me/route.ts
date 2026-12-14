import { NextResponse } from "next/server";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import User from "@/models/User";
import FounderProfile from "@/models/FounderProfile";
import { computeProfileStrength } from "@/lib/founderMatching";

async function ensureFounderProfile(userId: string, role: string) {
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
    headline: "Building on S.A.N.K.A.L.P.",
    avatarUrl: user?.avatar || "",
    city: user?.location || "Bengaluru",
    thesis: user?.bio || "",
    skills: user?.skills || [],
    githubUrl: user?.github || "",
    themeId: "alabaster",
    verifiedSources: {
      github: Boolean(user?.github),
      sankalpVerified: role !== "user",
    },
  });
  return profile;
}

export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    await dbConnect();
    const profile = await ensureFounderProfile(session.id, session.role);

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
    const profile = await ensureFounderProfile(session.id, session.role);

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
