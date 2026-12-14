import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import FounderProfile, { FOUNDER_ARCHETYPES, FOUNDER_VERTICALS } from "@/models/FounderProfile";

function slugifyHandle(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 22);
  return `${base || "founder"}-${crypto.randomBytes(2).toString("hex")}`;
}

/**
 * POST /api/founders/register
 * Executive founder registration — no college enrollment fields required.
 * Creates both a compatible User record and an initial FounderProfile dossier.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const primaryVertical = FOUNDER_VERTICALS.includes(body.primaryVertical) ? body.primaryVertical : "FinTech";
    const archetype = FOUNDER_ARCHETYPES.includes(body.archetype) ? body.archetype : "Technical / CTO";
    const city = String(body.city ?? "Bengaluru").trim() || "Bengaluru";
    const headline = String(body.headline ?? `${archetype} building in ${primaryVertical}`).trim();
    const thesis = String(body.thesis ?? "").trim();
    const lookingForRoles = Array.isArray(body.lookingForRoles) && body.lookingForRoles.length > 0
      ? body.lookingForRoles.map(String)
      : [archetype === "Technical / CTO" ? "GTM / Sales / Growth" : "Technical / CTO"];

    if (!name || !email || password.length < 8) {
      return NextResponse.json(
        { message: "Name, valid email, and a password of at least 8 characters are required." },
        { status: 400 }
      );
    }

    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) {
      return NextResponse.json({ message: "Server misconfiguration" }, { status: 500 });
    }

    await dbConnect();
    const existing = await User.findOne({ email }).select("_id").lean();
    if (existing) {
      return NextResponse.json(
        { message: "An account with this email already exists. Please sign in." },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const handle = slugifyHandle(name);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      handle,
      universityName: String(body.organization ?? "Independent Founder").trim() || "Independent Founder",
      enrollmentNumber: `FND-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      techStackPreference: primaryVertical,
      location: city,
      bio: thesis,
      role: "user",
    });

    const profile = await FounderProfile.create({
      userId: user._id,
      handle,
      fullName: name,
      headline,
      city,
      archetype,
      primaryVertical,
      thesis,
      lookingForRoles,
      stage: body.stage || "Validating Problem",
      commitment: body.commitment || "Full-time Now",
      equityRange: body.equityRange || "Equal 50/50",
    });

    const token = jwt.sign(
      { id: user._id.toString(), email: user.email, name: user.name, role: user.role },
      secret,
      { expiresIn: "30d" }
    );

    return NextResponse.json(
      {
        message: "Founder account created",
        token,
        profile,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Registration failed";
    console.error("[FOUNDERS_REGISTER_ERROR]", error);
    return NextResponse.json({ message }, { status: 500 });
  }
}
