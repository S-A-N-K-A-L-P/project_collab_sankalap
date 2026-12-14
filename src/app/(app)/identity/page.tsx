import type { Metadata } from "next";
import { IdentityHubClient } from "@/features/identity/IdentityHubClient";

export const metadata: Metadata = {
  title: "Identity, Cards & Workspaces · S.A.N.K.A.L.P.",
  description:
    "Manage your unified professional profile, optional discovery cards, portfolio visibility, and workspace-scoped RBAC permissions.",
};

export default function IdentityHubPage() {
  return <IdentityHubClient />;
}
