import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import authOptions from "@/lib/auth";
import { ArrowRight, Briefcase, CheckCircle2, Compass, Handshake, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "SANKALP Founder Network · Build with Complementary Founders",
  description:
    "Discover startup co-founders by vertical, showcase verified S.A.N.K.A.L.P. proof-of-work dossiers, and collaborate with clear role-based trust.",
};

export default async function PublicFoundersLandingPage() {
  const session = await getServerSession(authOptions);

  return (
    <main className="min-h-screen bg-[#FAF8F3] text-[#181A1F]">
      <header className="border-b border-[#E9E3D8] bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="text-base font-extrabold tracking-[0.07em] text-[#181A1F]">
              SANKALP
            </span>
            <span className="h-4 w-px bg-[#D9C7A7]" />
            <span className="font-serif text-sm italic text-[#565C68]">Founder Network</span>
          </Link>
          <div className="flex items-center gap-2.5">
            {session ? (
              <Link
                href="/founder-network"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
              >
                Open Workspace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login?callbackUrl=/founder-network"
                  className="rounded-full px-3.5 py-2 text-xs font-semibold text-[#565C68] hover:text-[#181A1F]"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
                >
                  Join SANKALP <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <section className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-[#F4ECE0] px-3.5 py-1 text-xs font-semibold text-[#7B5B27]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Builder Proof · Role-Based Governance
          </span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#181A1F] sm:text-5xl">
            Find your co-founder through proof of work.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#565C68]">
            SANKALP Founder Network connects verified engineers, product builders, and GTM operators
            across FinTech, EdTech, AI &amp; SaaS, Climate, HealthTech, and AgriTech — synced live
            between web and Android.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={session ? "/founder-network" : "/login?callbackUrl=/founder-network"}
              className="inline-flex items-center gap-2 rounded-full bg-[#8E6B32] px-6 py-3 text-sm font-semibold text-white hover:bg-[#7B5B27]"
            >
              {session ? "Enter Founder Network" : "Sign in to Founder Network"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="https://sankalp-founders.netlify.app"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[#D9C7A7] bg-white px-6 py-3 text-sm font-semibold text-[#181A1F] hover:bg-[#FBF7EE]"
            >
              Download Android App (APK) ↗
            </a>
          </div>
        </section>

        <section className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Compass,
              title: "Find your co-founder",
              desc: "Filter by AI & SaaS, FinTech, EdTech, or Climate with deterministic Role + Vertical compatibility scoring.",
            },
            {
              icon: Briefcase,
              title: "Your dossier",
              desc: "Publish a clean /@handle proof-of-work resume synced from verified S.A.N.K.A.L.P. projects & Syncro Git.",
            },
            {
              icon: Handshake,
              title: "Conversations that build",
              desc: "Send focused 3-prompt pitches, unlock 1-on-1 chat, and validate chemistry with a 7-day trial sprint.",
            },
            {
              icon: ShieldCheck,
              title: "Trust & role governance",
              desc: "Employer domain stealth shield, associate-verified proof badges, moderator delisting, and admin RBAC.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-[#E9E3D8] bg-white p-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4ECE0] text-[#8E6B32]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-bold text-[#181A1F]">{card.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#565C68]">{card.desc}</p>
              </div>
            );
          })}
        </section>

        <section className="mt-10 rounded-2xl border border-[#E9E3D8] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#181A1F]">
                Organized Role-Based Access Across S.A.N.K.A.L.P.
              </h2>
              <p className="mt-1 text-xs text-[#565C68]">
                Every tier builds trust progressively without cluttering the builder workflow.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              {["User", "SANKALP Member", "SANKALP Associate", "Platform Moderator", "Master Admin"].map(
                (r) => (
                  <span
                    key={r}
                    className="inline-flex items-center gap-1 rounded-full bg-[#E3F4EC] px-3 py-1 text-[#157A52]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {r}
                  </span>
                )
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
