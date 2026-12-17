import test from "node:test";
import assert from "node:assert/strict";
import {
  computeProfileStrength,
  isHiddenByStealth,
  scoreFounderCompatibility,
} from "./founderMatching.ts";

test("mutual FinTech CTO + FinTech GTM founders achieve top compatibility", () => {
  const breakdown = scoreFounderCompatibility(
    {
      archetype: "Technical / CTO",
      lookingForRoles: ["GTM / Sales / Growth", "Product & Design"],
      primaryVertical: "FinTech",
      subDomainTags: ["UPI", "Credit Risk"],
      commitment: "Full-time Now",
      equityRange: "Equal 50/50",
      stage: "MVP Built",
      city: "Bengaluru",
      remoteOk: true,
    },
    {
      archetype: "GTM / Sales / Growth",
      lookingForRoles: ["Technical / CTO"],
      primaryVertical: "FinTech",
      subDomainTags: ["UPI", "B2B Lending"],
      commitment: "Full-time Now",
      equityRange: "Equal 50/50",
      stage: "MVP Built",
      city: "Bengaluru",
      remoteOk: true,
    }
  );

  assert.equal(breakdown.roleFit, 35);
  assert.equal(breakdown.verticalFit, 27);
  assert.equal(breakdown.commitmentFit, 20);
  assert.equal(breakdown.stageGeoFit, 15);
  assert.equal(breakdown.total, 97);
  assert.match(breakdown.summary, /Mutual Technical \/ CTO/);
  assert.match(breakdown.summary, /Aligned in FinTech/);
});

test("misaligned role and vertical yields meaningfully lower compatibility", () => {
  const breakdown = scoreFounderCompatibility(
    {
      archetype: "Technical / CTO",
      lookingForRoles: ["Growth / GTM"],
      primaryVertical: "EdTech",
      commitment: "Full-time Now",
      stage: "Early Revenue",
      city: "Bengaluru",
      remoteOk: false,
    },
    {
      archetype: "Technical / CTO",
      lookingForRoles: ["Design / Brand"],
      primaryVertical: "AgriTech",
      commitment: "Nights & Weekends",
      stage: "Exploring Ideas",
      city: "Pune",
      remoteOk: false,
    }
  );

  assert.equal(breakdown.roleFit, 8);
  assert.equal(breakdown.verticalFit, 5);
  assert.ok(breakdown.total < 35);
});

test("stealth mode hides candidate from matching corporate email domains", () => {
  assert.equal(
    isHiddenByStealth("arjun@razorpay.com", ["Razorpay.com", "phonepe.com"]),
    true
  );
  assert.equal(
    isHiddenByStealth("meera@startup.in", ["razorpay.com"]),
    false
  );
  assert.equal(isHiddenByStealth("invalid-email", ["razorpay.com"]), false);
});

test("profile strength rewards complete executive dossiers", () => {
  const minimal = computeProfileStrength({});
  const complete = computeProfileStrength({
    headline: "Ex-Razorpay Payments Architect building SMB Credit OS",
    thesis:
      "Automating working-capital underwriting for Tier-2 Indian distributors via GST & UPI telemetry.",
    tractionCards: [{ title: "UPI Ledger Engine" }],
    experience: [{ company: "Razorpay" }],
    skills: ["Go", "UPI", "Risk Modeling"],
    lookingForRoles: ["Growth / GTM"],
    linkedinUrl: "https://linkedin.com/in/example",
  });

  assert.equal(minimal, 15);
  assert.equal(complete, 100);
});

test("business diligence engine surfaces confidence coverage, excluded fields, role overlap & equity risks", () => {
  const sparse = scoreFounderCompatibility(
    {
      archetype: "Technical / CTO",
      lookingForRoles: ["GTM / Sales / Growth"],
      primaryVertical: "AI & SaaS",
      commitment: "Full-time Now",
      stage: "MVP Built",
      city: "Bengaluru",
      remoteOk: false,
    },
    {
      archetype: "Technical / CTO",
      lookingForRoles: ["Product & Design"],
      primaryVertical: "AI & SaaS",
      commitment: "Nights & Weekends",
      stage: "Exploring Ideas",
      city: "Mumbai",
      remoteOk: false,
    }
  );

  assert.equal(sparse.totalComparable, 10);
  assert.ok(sparse.coveragePct <= 70);
  assert.ok(sparse.excludedFields.includes("Equity philosophy"));
  assert.ok(sparse.excludedFields.includes("Verified proof of work"));
  assert.ok(sparse.risks.some((r) => r.title === "Functional Role Overlap" && r.severity === "high"));
  assert.ok(sparse.risks.some((r) => r.title === "Commitment & Runway Mismatch" && r.severity === "high"));
  assert.equal(sparse.termComparisons.length, 5);
  assert.equal(sparse.diligencePrompts.length, 3);
  assert.match(sparse.suggestedSprint, /7-Day/);
  assert.equal(sparse.execution.isRoleOverlap, true);
});
