import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateLeadSla,
  parseAndDedupeLeadsCsv,
  scoreLeadDeterministic,
} from "./growthScoring.ts";

test("scoreLeadDeterministic ranks high-intent executive inbound lead as Hot and triggers sales handoff", () => {
  const { enrichment, scoring } = scoreLeadDeterministic({
    fullName: "Riya Malhotra",
    email: "riya@finscale.in",
    roleTitle: "Co-Founder & CTO",
    source: "web_form",
    notes: "Requesting enterprise pricing and pilot demo for Next.js + Razorpay stack",
    engagementCount: 3,
    consentStatus: "granted",
    handoffThreshold: 75,
  });

  assert.equal(enrichment.isCorporateEmail, true);
  assert.equal(enrichment.inferredCompany, "Finscale");
  assert.equal(enrichment.seniorityTier, "executive");
  assert.equal(enrichment.inferredVertical, "FinTech");
  assert.equal(scoring.score >= 80, true);
  assert.equal(scoring.grade, "hot");
  assert.equal(scoring.shouldHandoffToSales, true);
});

test("scoreLeadDeterministic suppresses DPDP/GDPR opted-out leads from sales handoff", () => {
  const { scoring } = scoreLeadDeterministic({
    fullName: "Opt Out User",
    email: "ceo@bigcorp.com",
    roleTitle: "CEO",
    source: "referral",
    consentStatus: "revoked",
    doNotContact: true,
  });

  assert.equal(scoring.score <= 15, true);
  assert.equal(scoring.shouldHandoffToSales, false);
});

test("parseAndDedupeLeadsCsv removes duplicate emails and skips malformed rows", () => {
  const csv = [
    "name,email,company,role,source,tags,notes",
    "Aarav Mehta,aarav@koshflow.io,KoshFlow,CTO,linkedin,B2B;AI,Interested in demo",
    "Aarav Duplicate,AARAV@koshflow.io,KoshFlow,CTO,csv,,Duplicate row",
    "Invalid Row,not-an-email,None,Dev,csv,,Skip me",
    "Neha Singh,neha@edupulse.in,EduPulse,VP Growth,web_form,EdTech,Need campaign AI",
  ].join("\n");

  const parsed = parseAndDedupeLeadsCsv(csv);
  assert.equal(parsed.leads.length, 2);
  assert.equal(parsed.duplicateEmailsInCsv, 1);
  assert.equal(parsed.skippedInvalid, 1);
  assert.equal(parsed.leads[0].source, "linkedin");
  assert.equal(parsed.leads[1].source, "web_form");
});

test("evaluateLeadSla detects breached vs on-track SLA timers cleanly", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const breached = evaluateLeadSla({
    grade: "hot", // 2h SLA
    createdAt: "2026-12-15T08:00:00Z",
    now,
  });
  assert.equal(breached.status, "breached");

  const onTrack = evaluateLeadSla({
    grade: "warm", // 24h SLA
    createdAt: "2026-12-15T10:00:00Z",
    now,
  });
  assert.equal(onTrack.status, "on_track");
});
