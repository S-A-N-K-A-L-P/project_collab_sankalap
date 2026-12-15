import type { Metadata } from "next";
import { GrowthPlatformWorkspace } from "@/features/growth/GrowthPlatformWorkspace";

export const metadata: Metadata = {
  title: "AI Growth & Marketing Automation OS · S.A.N.K.A.L.P.",
  description:
    "Intelligent Lead Management, Explainable AI Lead Scoring, Human-in-the-Loop Follow-ups, Content Studio, Social Planner, Campaign AI, and RBAC-governed Business Analytics.",
};

export default function GrowthPlatformPage() {
  return <GrowthPlatformWorkspace />;
}
