import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateUniqueHandle,
  buildHydratedFounderDraft,
  cleanPersonName,
  computeProfileRepairPatch,
  inferArchetypeFromSignals,
  inferVerticalsFromSignals,
  isLowSignalText,
} from "./founderBackfillHelpers.ts";

test("isLowSignalText filters out noisy placeholder titles like test, vdhsh, and keyboard mash", () => {
  assert.equal(isLowSignalText("test"), true);
  assert.equal(isLowSignalText("vdhsh"), true);
  assert.equal(isLowSignalText("asdf"), true);
  assert.equal(isLowSignalText("asdfgfdsasdf"), true);
  assert.equal(isLowSignalText("n/a"), true);
  assert.equal(isLowSignalText("Exnow"), false);
  assert.equal(isLowSignalText("App Feed System"), false);
  assert.equal(isLowSignalText("Syncro Git Automation"), false);
});

test("buildHydratedFounderDraft extracts clean proof cards while discarding test proposals", () => {
  const taken = new Set<string>();
  const handle = allocateUniqueHandle("deepinder-singh", taken, "65f0a1b2c3d4e5f6a7b8c9d0");

  const draft = buildHydratedFounderDraft({
    user: {
      _id: "65f0a1b2c3d4e5f6a7b8c9d0",
      name: "deepinder singh",
      email: "deepinder@example.com",
      universityName: "Chandigarh University",
      techStackPreference: "FinTech, Next.js, UPI",
      github: "deepinder-dev",
      role: "sankalp_member",
      reputation: 140,
    },
    projects: [
      {
        _id: "p1",
        title: "PayLedger UPI",
        description: "Instant merchant reconciliation engine for Tier-2 Indian shops.",
        status: "completed",
        progress: 100,
        version: "v1.2.0",
        techStack: ["Next.js", "MongoDB"],
      },
    ],
    proposals: [
      { _id: "pr1", title: "test", description: "test", status: "proposal", upvotes: 2 },
      { _id: "pr2", title: "vdhsh", description: "vdhsh", status: "proposal", upvotes: 1 },
      {
        _id: "pr3",
        title: "Exnow Real-Time Alerts",
        description: "Event-driven notification router for distributed engineering teams.",
        status: "approved",
        upvotes: 14,
      },
    ],
    uniqueHandle: handle,
  });

  assert.equal(draft.fullName, "Deepinder Singh");
  assert.equal(draft.handle, "deepinder-singh");
  assert.equal(draft.primaryVertical, "FinTech");
  assert.equal(draft.stage, "MVP Built");
  assert.equal(draft.verifiedSources.sankalpVerified, true);
  assert.equal(draft.verifiedSources.github, true);
  assert.equal(draft.githubUrl, "https://github.com/deepinder-dev");
  assert.equal(draft.education[0]?.institution, "Chandigarh University");
  // Should include PayLedger UPI and Exnow Real-Time Alerts, but NOT "test" or "vdhsh"
  assert.equal(draft.tractionCards.some((c) => c.title === "PayLedger UPI"), true);
  assert.equal(draft.tractionCards.some((c) => c.title === "Exnow Real-Time Alerts"), true);
  assert.equal(draft.tractionCards.some((c) => c.title === "test" || c.title === "vdhsh"), false);
});

test("computeProfileRepairPatch preserves custom thesis while repairing missing fields and stripping noisy cards", () => {
  const draft = buildHydratedFounderDraft({
    user: {
      _id: "65f0a1b2c3d4e5f6a7b8c9d1",
      name: "Anjali Sanjay Tripathi",
      universityName: "IIT Delhi",
      techStackPreference: "Figma, Product Design, EdTech",
      role: "master_admin",
    },
    projects: [
      {
        _id: "proj-ed",
        title: "CampusMentor LMS",
        description: "Peer mentorship marketplace for college engineering cohorts.",
        status: "active",
        progress: 65,
      },
    ],
    proposals: [],
    uniqueHandle: "anjali-tripathi",
  });

  assert.equal(inferVerticalsFromSignals("EdTech student mentoring").primary, "EdTech");
  assert.equal(inferArchetypeFromSignals("Figma Product Design"), "Product & Design");
  assert.equal(cleanPersonName("tushar"), "Tushar");
  assert.equal(cleanPersonName("Arnav sood"), "Arnav Sood");

  const { patch, addedProofCount } = computeProfileRepairPatch(
    {
      handle: "anjali-custom",
      fullName: "Anjali Sanjay Tripathi",
      headline: "Building on S.A.N.K.A.L.P.",
      thesis: "My hand-written custom founder thesis that must never be overwritten.",
      city: "Delhi",
      primaryVertical: "EdTech",
      archetype: "Product & Design",
      stage: "Validating Problem",
      commitment: "Full-time Now",
      skills: [],
      education: [],
      tractionCards: [
        {
          id: "bad-auto",
          title: "vdhsh",
          metric: "",
          description: "",
          url: "",
          verified: false,
          source: "sankalp",
        },
      ],
      verifiedSources: { github: false, linkedin: false, workEmail: false, sankalpVerified: false },
    },
    draft
  );

  // Hand-written thesis & custom handle preserved
  assert.equal("thesis" in patch, false);
  assert.equal("handle" in patch, false);
  // Default headline, empty skills, empty education, verified badge, and bad proof card repaired
  assert.equal(typeof patch.headline, "string");
  assert.equal(Array.isArray(patch.skills), true);
  assert.equal(Array.isArray(patch.education), true);
  assert.equal(addedProofCount, 1);
  assert.equal(
    (patch.tractionCards as Array<{ title: string }>).some((c) => c.title === "vdhsh"),
    false
  );
  assert.equal(
    (patch.tractionCards as Array<{ title: string }>).some((c) => c.title === "CampusMentor LMS"),
    true
  );
  assert.equal((patch.verifiedSources as { sankalpVerified: boolean }).sankalpVerified, true);
});
