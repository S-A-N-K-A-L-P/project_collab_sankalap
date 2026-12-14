import { getServerSession } from "next-auth";
import authOptions from "@/lib/auth";
import { getMobileSessionSafe } from "@/lib/mobileAuth";
import dbConnect from "@/lib/mongodb";
import User from "@/models/User";
import {
  type FounderCapabilities,
  getFounderCapabilities,
  normalizeAppRole,
} from "@/lib/founderRbac";
import type { AppRole } from "@/lib/roles";

export interface FounderAuthSession {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  isPro: boolean;
  capabilities: FounderCapabilities;
  source: "mobile_jwt" | "next_auth";
}

/**
 * Unified server-side authentication + live DB RBAC hydration for /api/founders/*.
 * Accepts BOTH Flutter Bearer JWTs AND NextAuth web cookies, then reads the
 * authoritative role & Pro status from MongoDB so privilege updates apply instantly.
 */
export async function requireFounderSession(req: Request): Promise<FounderAuthSession> {
  let userId = "";
  let fallbackEmail = "";
  let fallbackName = "";
  let fallbackRole = "user";
  let source: "mobile_jwt" | "next_auth" = "next_auth";

  const mobile = getMobileSessionSafe(req);
  if (mobile?.id) {
    userId = mobile.id;
    fallbackEmail = mobile.email || "";
    fallbackName = mobile.name || "";
    fallbackRole = mobile.role || "user";
    source = "mobile_jwt";
  } else {
    const webSession = await getServerSession(authOptions);
    const webUser = webSession?.user as
      | { id?: string; email?: string; name?: string; role?: string }
      | undefined;
    if (webUser?.id) {
      userId = webUser.id;
      fallbackEmail = webUser.email || "";
      fallbackName = webUser.name || "";
      fallbackRole = webUser.role || "user";
      source = "next_auth";
    }
  }

  if (!userId) {
    throw new Error("Authentication required");
  }

  await dbConnect();
  const dbUser = await User.findById(userId)
    .select("email name role isPro")
    .lean<{ email?: string; name?: string; role?: string; isPro?: boolean } | null>();

  const role = normalizeAppRole(dbUser?.role ?? fallbackRole);
  const isPro = Boolean(dbUser?.isPro);

  return {
    id: userId,
    email: dbUser?.email ?? fallbackEmail,
    name: dbUser?.name ?? fallbackName,
    role,
    isPro,
    capabilities: getFounderCapabilities(role, isPro),
    source,
  };
}
