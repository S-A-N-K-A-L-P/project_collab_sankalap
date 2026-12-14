import test from "node:test";
import assert from "node:assert/strict";
import {
  canPerformModerationAction,
  getFounderCapabilities,
  normalizeAppRole,
} from "./founderRbac.ts";

test("role hierarchy enforces progressive pitch & stealth domain quotas", () => {
  const basic = getFounderCapabilities("user", false);
  assert.equal(basic.maxActivePitches, 3);
  assert.equal(basic.maxStealthDomains, 1);
  assert.equal(basic.hasTrustConsole, false);

  const member = getFounderCapabilities("sankalp_member", false);
  assert.equal(member.maxActivePitches, 10);
  assert.equal(member.maxStealthDomains, 3);
  assert.equal(member.canVerifyFounders, false);

  const proUser = getFounderCapabilities("user", true);
  assert.equal(proUser.maxActivePitches, null);
  assert.equal(proUser.maxStealthDomains, null);
  assert.equal(proUser.canVerifyFounders, false);
});

test("RBAC moderation actions enforce least privilege across admin tiers", () => {
  assert.equal(canPerformModerationAction("user", "verify"), false);
  assert.equal(canPerformModerationAction("sankalp_member", "verify"), false);

  // Associate can verify founder proofs, cannot delist or change roles
  assert.equal(canPerformModerationAction("sankalp_associate", "verify"), true);
  assert.equal(canPerformModerationAction("sankalp_associate", "visibility"), false);
  assert.equal(canPerformModerationAction("sankalp_associate", "role"), false);

  // Moderator can verify and delist listings, cannot assign platform roles
  assert.equal(canPerformModerationAction("platform_moderator", "verify"), true);
  assert.equal(canPerformModerationAction("platform_moderator", "visibility"), true);
  assert.equal(canPerformModerationAction("platform_moderator", "role"), false);

  // Master admin has full governance access
  assert.equal(canPerformModerationAction("master_admin", "verify"), true);
  assert.equal(canPerformModerationAction("master_admin", "visibility"), true);
  assert.equal(canPerformModerationAction("master_admin", "role"), true);
});

test("legacy admin aliases normalize cleanly without breaking access", () => {
  assert.equal(normalizeAppRole("pixel_admin"), "master_admin");
  assert.equal(normalizeAppRole("unknown_role"), "user");
});
