import test from "node:test";
import assert from "node:assert/strict";
import {
  buildImmutableApplicationSnapshot,
  canModifyMembershipRole,
  canViewPortfolio,
  evaluateWorkspaceAccess,
  sanitizeApplicationForRole,
  sanitizePublicPortfolioPayload,
  type MembershipRecord,
  type ResourceAssignmentRecord,
} from "./workspaceRbac.ts";

test("SECURITY: cross-organization isolation blocks Recruiter in Company A from Company B applications", () => {
  const recruiterA: MembershipRecord = {
    userId: "user-recruiter",
    workspaceType: "org",
    workspaceId: "org-company-a",
    role: "recruiter",
    status: "active",
  };

  const assignmentsA: ResourceAssignmentRecord[] = [
    {
      userId: "user-recruiter",
      workspaceType: "org",
      workspaceId: "org-company-a",
      resourceType: "campaign",
      resourceId: "camp-a-1",
      status: "active",
    },
  ];

  // Allowed on assigned campaign in Company A
  const allowedA = evaluateWorkspaceAccess(
    {
      actorUserId: "user-recruiter",
      workspaceType: "org",
      workspaceId: "org-company-a",
      requiredPermission: "hiring:read_applications",
      resource: { type: "campaign", id: "camp-a-1", workspaceId: "org-company-a" },
    },
    recruiterA,
    assignmentsA
  );
  assert.equal(allowedA.allowed, true);

  // Denied on Company B workspace
  const deniedB = evaluateWorkspaceAccess(
    {
      actorUserId: "user-recruiter",
      workspaceType: "org",
      workspaceId: "org-company-b",
      requiredPermission: "hiring:read_applications",
      resource: { type: "campaign", id: "camp-b-1", workspaceId: "org-company-b" },
    },
    recruiterA,
    assignmentsA
  );
  assert.equal(deniedB.allowed, false);

  // Denied even when requesting Company A workspace with a resource owned by Company B
  const deniedResourceMismatch = evaluateWorkspaceAccess(
    {
      actorUserId: "user-recruiter",
      workspaceType: "org",
      workspaceId: "org-company-a",
      requiredPermission: "hiring:read_applications",
      resource: { type: "campaign", id: "camp-b-1", workspaceId: "org-company-b" },
    },
    recruiterA,
    assignmentsA
  );
  assert.equal(deniedResourceMismatch.allowed, false);
});

test("SECURITY: immediate access revocation & expiry block previously active memberships", () => {
  const revokedMember: MembershipRecord = {
    userId: "user-ex-admin",
    workspaceType: "venture",
    workspaceId: "venture-1",
    role: "admin",
    status: "revoked",
    revokedAt: new Date("2026-12-14T10:00:00Z"),
  };

  const decisionRevoked = evaluateWorkspaceAccess(
    {
      actorUserId: "user-ex-admin",
      workspaceType: "venture",
      workspaceId: "venture-1",
      requiredPermission: "projects:read",
    },
    revokedMember
  );
  assert.equal(decisionRevoked.allowed, false);

  const expiredGuest: MembershipRecord = {
    userId: "user-guest",
    workspaceType: "venture",
    workspaceId: "venture-1",
    role: "guest",
    status: "active",
    expiresAt: new Date("2026-12-10T00:00:00Z"),
  };
  const decisionExpired = evaluateWorkspaceAccess(
    {
      actorUserId: "user-guest",
      workspaceType: "venture",
      workspaceId: "venture-1",
      requiredPermission: "projects:read",
      now: new Date("2026-12-15T00:00:00Z"),
    },
    expiredGuest
  );
  assert.equal(decisionExpired.allowed, false);
});

test("SECURITY: prevents self-promotion to admin/owner and enforces cards never grant workspace admin", () => {
  // Activating a Founder card does NOT grant venture admin or finance permissions
  const memberWithFounderCard: MembershipRecord = {
    userId: "user-founder-card",
    workspaceType: "venture",
    workspaceId: "venture-1",
    role: "member",
    status: "active",
  };
  const financeCheck = evaluateWorkspaceAccess(
    {
      actorUserId: "user-founder-card",
      workspaceType: "venture",
      workspaceId: "venture-1",
      requiredPermission: "finance:view_metrics",
      activeCards: ["founder", "builder"],
    },
    memberWithFounderCard
  );
  assert.equal(financeCheck.allowed, false);

  // Admin cannot self-promote to Owner
  const adminMembership: MembershipRecord = {
    userId: "user-admin",
    workspaceType: "org",
    workspaceId: "org-1",
    role: "admin",
    status: "active",
  };
  const selfPromo = canModifyMembershipRole({
    actorMembership: adminMembership,
    targetUserId: "user-admin",
    currentTargetRole: "admin",
    nextRole: "owner",
  });
  assert.equal(selfPromo.allowed, false);

  // Admin cannot promote someone else to Admin or Owner, nor grant billing subscription permission
  const adminPromoteOther = canModifyMembershipRole({
    actorMembership: adminMembership,
    targetUserId: "user-other",
    currentTargetRole: "member",
    nextRole: "admin",
  });
  assert.equal(adminPromoteOther.allowed, false);

  const adminGrantBilling = canModifyMembershipRole({
    actorMembership: adminMembership,
    targetUserId: "user-accountant",
    currentTargetRole: "member",
    nextRole: "member",
    nextExtraPermissions: ["finance:manage_subscription"],
  });
  assert.equal(adminGrantBilling.allowed, false);

  // Owner CAN grant additive billing permission to an accountant without making them Admin
  const ownerMembership: MembershipRecord = {
    userId: "user-owner",
    workspaceType: "org",
    workspaceId: "org-1",
    role: "owner",
    status: "active",
  };
  const ownerGrantBilling = canModifyMembershipRole({
    actorMembership: ownerMembership,
    targetUserId: "user-accountant",
    currentTargetRole: "member",
    nextRole: "member",
    nextExtraPermissions: ["finance:manage_subscription"],
  });
  assert.equal(ownerGrantBilling.allowed, true);
});

test("SECURITY: splits sensitive BI, Finance, Interviewer, and Billing permissions cleanly", () => {
  // Recruiter has hiring access, NEVER finance
  const recruiter: MembershipRecord = {
    userId: "u-rec",
    workspaceType: "org",
    workspaceId: "org-1",
    role: "recruiter",
    status: "active",
  };
  assert.equal(
    evaluateWorkspaceAccess(
      {
        actorUserId: "u-rec",
        workspaceType: "org",
        workspaceId: "org-1",
        requiredPermission: "finance:view_metrics",
      },
      recruiter
    ).allowed,
    false
  );

  // Accountant with additive billing permission can manage subscription WITHOUT admin member control
  const accountant: MembershipRecord = {
    userId: "u-acct",
    workspaceType: "org",
    workspaceId: "org-1",
    role: "member",
    extraPermissions: ["finance:view_metrics", "finance:manage_subscription"],
    status: "active",
  };
  assert.equal(
    evaluateWorkspaceAccess(
      {
        actorUserId: "u-acct",
        workspaceType: "org",
        workspaceId: "org-1",
        requiredPermission: "finance:manage_subscription",
      },
      accountant
    ).allowed,
    true
  );
  assert.equal(
    evaluateWorkspaceAccess(
      {
        actorUserId: "u-acct",
        workspaceType: "org",
        workspaceId: "org-1",
        requiredPermission: "members:assign_role",
      },
      accountant
    ).allowed,
    false
  );

  // Analyst can read BI metrics, CANNOT export or manage sources unless separately granted
  const analyst: MembershipRecord = {
    userId: "u-an",
    workspaceType: "venture",
    workspaceId: "v-1",
    role: "analyst",
    status: "active",
  };
  assert.equal(
    evaluateWorkspaceAccess(
      { actorUserId: "u-an", workspaceType: "venture", workspaceId: "v-1", requiredPermission: "bi:read_metrics" },
      analyst
    ).allowed,
    true
  );
  assert.equal(
    evaluateWorkspaceAccess(
      { actorUserId: "u-an", workspaceType: "venture", workspaceId: "v-1", requiredPermission: "bi:export" },
      analyst
    ).allowed,
    false
  );
  assert.equal(
    evaluateWorkspaceAccess(
      { actorUserId: "u-an", workspaceType: "venture", workspaceId: "v-1", requiredPermission: "bi:manage_sources" },
      analyst
    ).allowed,
    false
  );

  // Interviewer sees ONLY assigned interview, NOT unassigned candidates
  const interviewer: MembershipRecord = {
    userId: "u-int",
    workspaceType: "org",
    workspaceId: "org-1",
    role: "interviewer",
    status: "active",
  };
  const assignments: ResourceAssignmentRecord[] = [
    {
      userId: "u-int",
      workspaceType: "org",
      workspaceId: "org-1",
      resourceType: "interview",
      resourceId: "int-101",
      status: "active",
    },
  ];
  assert.equal(
    evaluateWorkspaceAccess(
      {
        actorUserId: "u-int",
        workspaceType: "org",
        workspaceId: "org-1",
        requiredPermission: "hiring:read_applications",
        resource: { type: "interview", id: "int-101", workspaceId: "org-1" },
      },
      interviewer,
      assignments
    ).allowed,
    true
  );
  assert.equal(
    evaluateWorkspaceAccess(
      {
        actorUserId: "u-int",
        workspaceType: "org",
        workspaceId: "org-1",
        requiredPermission: "hiring:read_applications",
        resource: { type: "interview", id: "int-999", workspaceId: "org-1" },
      },
      interviewer,
      assignments
    ).allowed,
    false
  );
});

test("SECURITY: protects private fields on portfolio publish, honors portfolio visibility, and freezes application snapshots", () => {
  // Private portfolio draft is hidden from non-owners
  assert.equal(
    canViewPortfolio({ visibility: "private", ownerUserId: "u-1", viewerUserId: "u-2" }).allowed,
    false
  );
  assert.equal(
    canViewPortfolio({ visibility: "private", ownerUserId: "u-1", viewerUserId: "u-1" }).allowed,
    true
  );
  // Unlisted is viewable via direct link but not search-indexed
  const unlisted = canViewPortfolio({ visibility: "unlisted", ownerUserId: "u-1", viewerUserId: null });
  assert.equal(unlisted.allowed, true);
  assert.equal(unlisted.indexable, false);

  // Publishing a portfolio NEVER exposes resume, salary, contact info, hiring activity, or business metrics
  const sanitized = sanitizePublicPortfolioPayload({
    name: "Tushar",
    headline: "Builder",
    email: "private@example.com",
    phone: "+91-9999999999",
    privateResumeUrl: "https://private/resume.pdf",
    salaryExpectation: "₹45 LPA",
    hiringActivity: [{ company: "Acme", stage: "Offer" }],
    businessMetrics: { mrr: 1200000 },
    stealthDomains: ["currentemployer.com"],
    projects: [{ title: "Syncro" }],
  });
  assert.equal("email" in sanitized, false);
  assert.equal("phone" in sanitized, false);
  assert.equal("privateResumeUrl" in sanitized, false);
  assert.equal("salaryExpectation" in sanitized, false);
  assert.equal("hiringActivity" in sanitized, false);
  assert.equal("businessMetrics" in sanitized, false);
  assert.equal("stealthDomains" in sanitized, false);
  assert.equal(sanitized.name, "Tushar");

  // Submitted application snapshot stays immutable if user mutates profile later
  const liveSkills = ["Next.js", "MongoDB"];
  const snapshot = buildImmutableApplicationSnapshot({
    fullName: "Aarav",
    headline: "Systems Engineer",
    location: "Bengaluru",
    skills: liveSkills,
    experience: [{ role: "SWE", company: "Razorpay", period: "2023-2025", highlight: "Led UPI" }],
    resumeUrl: "https://vault/aarav-v1.pdf",
    salaryExpectation: "₹32 LPA",
    evidenceSummary: [{ projectId: "p1", title: "PayLedger", verified: true }],
  });
  liveSkills.push("Rust");
  assert.deepEqual(snapshot.skills, ["Next.js", "MongoDB"]);

  // Interviewer cannot see salaryExpectation; applicant cannot see internal interviewFeedback
  const app = {
    id: "app-1",
    campaignId: "camp-1",
    workspaceId: "org-1",
    applicantUserId: "u-cand",
    stage: "technical_interview",
    profileSnapshot: snapshot,
    interviewFeedback: [
      { reviewerUserId: "u-int-1", notes: "Strong systems design", rating: 5 },
      { reviewerUserId: "u-int-2", notes: "Good culture fit", rating: 4 },
    ],
  };
  const forInterviewer = sanitizeApplicationForRole(app, { userId: "u-int-1", role: "interviewer" });
  assert.equal(forInterviewer.profileSnapshot.salaryExpectation, undefined);
  assert.equal(forInterviewer.interviewFeedback?.length, 1);

  const forApplicant = sanitizeApplicationForRole(app, { userId: "u-cand", role: "applicant" });
  assert.equal("interviewFeedback" in forApplicant, false);
});
