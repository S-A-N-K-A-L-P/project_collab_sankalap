import { Suspense } from "react";
import type { Metadata } from "next";
import { FounderNetworkWorkspace } from "@/features/founders/FounderNetworkWorkspace";

export const metadata: Metadata = {
  title: "SANKALP Founder Network · Co-Founder Discovery & Dossier",
  description:
    "Discover complementary co-founders across verticals, build your proof-of-work dossier, and manage trust & role-based access.",
};

export default function FounderNetworkPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-[#E9E3D8] bg-[#FAF8F3] p-10 text-center text-sm text-[#565C68]">
          Loading SANKALP Founder Network...
        </div>
      }
    >
      <FounderNetworkWorkspace />
    </Suspense>
  );
}
