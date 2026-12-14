import type { AppRole } from "./roles";

export interface FounderCapabilities {
  role: AppRole;
  roleLabel: string;
  isPro: boolean;
  canDiscover: boolean;
  canEditOwnDossier: boolean;
  canSendPitch: boolean;
  /** null means unlimited */
  maxActivePitches: number | null;
  /** null means unlimited */
  maxStealthDomains: number | null;
  canImportSankalpProof: boolean;
  canVerifyFounders: boolean;
  canModerateListings: boolean;
  canManageRoles: boolean;
  hasTrustConsole: boolean;
}

const VALID_ROLES: Set<string> = new Set([
  "user",
  "sankalp_member",
  "sankalp_associate",
  "platform_moderator",
  "master_admin",
]);

const FOUNDER_ROLE_LABELS: Record<AppRole, string> = {
  user: "User",
  sankalp_member: "SANKALP Member",
  sankalp_associate: "SANKALP Associate",
  platform_moderator: "Platform Moderator",
  master_admin: "Master Admin",
};

export function normalizeAppRole(role?: string | null): AppRole {
  if (role && VALID_ROLES.has(role)) return role as AppRole;
  if (role === "admin" || role === "pixel_admin") return "master_admin";
  return "user";
}

/**
 * Pure deterministic RBAC policy for SANKALP Founder Network (Web + Mobile).
 */
export function getFounderCapabilities(
  rawRole?: string | null,
  isPro = false
): FounderCapabilities {
  const role = normalizeAppRole(rawRole);
  const admin =
    role === "sankalp_associate" ||
    role === "platform_moderator" ||
    role === "master_admin";
  const moderator = role === "platform_moderator" || role === "master_admin";
  const master = role === "master_admin";

  let maxActivePitches: number | null = 3;
  let maxStealthDomains: number | null = 1;

  if (isPro || admin) {
    maxActivePitches = null;
    maxStealthDomains = null;
  } else if (role === "sankalp_member") {
    maxActivePitches = 10;
    maxStealthDomains = 3;
  }

  return {
    role,
    roleLabel: FOUNDER_ROLE_LABELS[role] ?? "User",
    isPro,
    canDiscover: true,
    canEditOwnDossier: true,
    canSendPitch: true,
    maxActivePitches,
    maxStealthDomains,
    canImportSankalpProof: true,
    canVerifyFounders: admin,
    canModerateListings: moderator,
    canManageRoles: master,
    hasTrustConsole: admin || moderator || master,
  };
}

export function canPerformModerationAction(
  rawRole: string | undefined | null,
  action: "verify" | "visibility" | "role"
): boolean {
  const caps = getFounderCapabilities(rawRole);
  if (action === "verify") return caps.canVerifyFounders;
  if (action === "visibility") return caps.canModerateListings;
  if (action === "role") return caps.canManageRoles;
  return false;
}
