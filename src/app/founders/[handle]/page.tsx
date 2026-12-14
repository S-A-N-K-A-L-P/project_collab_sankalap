import Link from "next/link";
import { notFound } from "next/navigation";
import dbConnect from "@/lib/mongodb";
import FounderProfile from "@/models/FounderProfile";
import { repairAndBackfillAllFounderProfiles } from "@/lib/founderBackfill";

export const dynamic = "force-dynamic";

interface TractionItem {
  id: string;
  title: string;
  metric?: string;
  description?: string;
  url?: string;
  verified?: boolean;
  source?: string;
}

interface ExperienceItem {
  role: string;
  company: string;
  period?: string;
  highlight?: string;
}

interface DossierRecord {
  handle: string;
  fullName: string;
  headline?: string;
  city?: string;
  remoteOk?: boolean;
  archetype: string;
  primaryVertical: string;
  startupName?: string;
  thesis?: string;
  stage?: string;
  commitment?: string;
  lookingForRoles?: string[];
  lookingForNote?: string;
  equityRange?: string;
  tractionCards?: TractionItem[];
  experience?: ExperienceItem[];
  skills?: string[];
  themeId?: string;
  verifiedSources?: {
    github?: boolean;
    linkedin?: boolean;
    workEmail?: boolean;
    sankalpVerified?: boolean;
  };
}

export default async function PublicFounderDossierPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const normalized = handle.toLowerCase().trim();
  await dbConnect();
  let profile = (await FounderProfile.findOneAndUpdate(
    { handle: normalized, isListed: true },
    { $inc: { dossierViews: 1 } },
    { new: true }
  )
    .select("-stealthDomains")
    .lean()) as DossierRecord | null;

  if (!profile) {
    await repairAndBackfillAllFounderProfiles();
    profile = (await FounderProfile.findOneAndUpdate(
      { handle: normalized, isListed: true },
      { $inc: { dossierViews: 1 } },
      { new: true }
    )
      .select("-stealthDomains")
      .lean()) as DossierRecord | null;
  }

  if (!profile) {
    notFound();
  }

  const isDark =
    profile.themeId === "obsidian" || profile.themeId === "fintech_ledger";
  const pageBg = isDark
    ? profile.themeId === "fintech_ledger"
      ? "#0C1714"
      : "#11141B"
    : "#FAF8F3";
  const cardBg = isDark
    ? profile.themeId === "fintech_ledger"
      ? "#12231E"
      : "#181D27"
    : "#FFFFFF";
  const textPrimary = isDark ? "#F5F2EB" : "#181A1F";
  const textMuted = isDark ? "#A0A8B8" : "#565C68";
  const borderCol = isDark ? "#2A3242" : "#E9E3D8";
  const accent = isDark
    ? profile.themeId === "fintech_ledger"
      ? "#29A87B"
      : "#C8A96E"
    : "#8E6B32";
  const mintBg = isDark ? "rgba(41,168,123,0.16)" : "#E3F4EC";
  const mintText = isDark ? "#5CD3A8" : "#157A52";

  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: pageBg,
        color: textPrimary,
        padding: "36px 20px 64px",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ maxWidth: 800, margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 24,
          }}
        >
          <Link
            href="/founders"
            style={{
              textDecoration: "none",
              color: textPrimary,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <strong style={{ letterSpacing: "0.08em", fontSize: 15 }}>SANKALP</strong>
            <span style={{ color: borderCol }}>|</span>
            <span style={{ fontStyle: "italic", fontSize: 13, color: textMuted }}>
              Founder Network
            </span>
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12.5, color: accent, fontWeight: 600 }}>
              @{profile.handle}
            </span>
            <Link
              href="/founder-network"
              style={{
                backgroundColor: accent,
                color: isDark ? "#11141B" : "#FFFFFF",
                textDecoration: "none",
                borderRadius: 999,
                padding: "7px 14px",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              Pitch on SANKALP →
            </Link>
          </div>
        </header>

        <section
          style={{
            backgroundColor: cardBg,
            border: `1px solid ${borderCol}`,
            borderRadius: 20,
            padding: 28,
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            <span
              style={{
                backgroundColor: mintBg,
                color: mintText,
                borderRadius: 999,
                padding: "4px 12px",
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {profile.primaryVertical}
            </span>
            <span
              style={{
                border: `1px solid ${borderCol}`,
                borderRadius: 999,
                padding: "4px 12px",
                fontSize: 12,
                color: textMuted,
              }}
            >
              {profile.archetype}
            </span>
            {profile.stage && (
              <span
                style={{
                  border: `1px solid ${borderCol}`,
                  borderRadius: 999,
                  padding: "4px 12px",
                  fontSize: 12,
                  color: textMuted,
                }}
              >
                {profile.stage}
              </span>
            )}
            {profile.verifiedSources?.sankalpVerified && (
              <span
                style={{
                  backgroundColor: mintBg,
                  color: mintText,
                  borderRadius: 999,
                  padding: "4px 12px",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                ✓ SANKALP Verified
              </span>
            )}
          </div>

          <h1 style={{ fontSize: 32, margin: "0 0 6px", fontWeight: 700 }}>
            {profile.fullName}
          </h1>
          {profile.headline && (
            <p style={{ fontSize: 16, color: textMuted, margin: "0 0 14px" }}>
              {profile.headline}
            </p>
          )}
          <div style={{ fontSize: 13, color: textMuted }}>
            {profile.city || "Bengaluru"}
            {profile.remoteOk ? " · Remote-friendly" : ""}
            {profile.commitment ? ` · ${profile.commitment}` : ""}
            {profile.equityRange ? ` · Equity: ${profile.equityRange}` : ""}
          </div>

          {profile.thesis && (
            <div
              style={{
                marginTop: 20,
                paddingTop: 18,
                borderTop: `1px solid ${borderCol}`,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: textPrimary,
                  marginBottom: 6,
                }}
              >
                Startup thesis {profile.startupName ? `· ${profile.startupName}` : ""}
              </div>
              <p style={{ margin: 0, lineHeight: 1.65, fontSize: 14.5, color: textMuted }}>
                {profile.thesis}
              </p>
            </div>
          )}
        </section>

        {(profile.tractionCards?.length ?? 0) > 0 && (
          <section
            style={{
              backgroundColor: cardBg,
              border: `1px solid ${borderCol}`,
              borderRadius: 20,
              padding: 26,
              marginBottom: 16,
            }}
          >
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 14px" }}>
              Proof of work
            </h2>
            <div style={{ display: "grid", gap: 10 }}>
              {profile.tractionCards!.map((card) => (
                <div
                  key={card.id}
                  style={{
                    border: `1px solid ${borderCol}`,
                    borderRadius: 14,
                    padding: 14,
                    backgroundColor: pageBg,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      alignItems: "baseline",
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>
                      {card.verified ? "✓ " : ""}
                      {card.title}
                    </strong>
                    {card.metric && (
                      <span style={{ color: accent, fontSize: 12.5, fontWeight: 700 }}>
                        {card.metric}
                      </span>
                    )}
                  </div>
                  {card.description && (
                    <p style={{ margin: "6px 0 0", fontSize: 13.5, color: textMuted }}>
                      {card.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {(profile.experience?.length ?? 0) > 0 && (
          <section
            style={{
              backgroundColor: cardBg,
              border: `1px solid ${borderCol}`,
              borderRadius: 20,
              padding: 26,
              marginBottom: 16,
            }}
          >
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 14px" }}>
              Operating experience
            </h2>
            <div style={{ display: "grid", gap: 12 }}>
              {profile.experience!.map((item, idx) => (
                <div key={`${item.company}-${idx}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <strong style={{ fontSize: 14 }}>
                      {item.role} · {item.company}
                    </strong>
                    <span style={{ fontSize: 12.5, color: textMuted }}>{item.period}</span>
                  </div>
                  {item.highlight && (
                    <p style={{ margin: "4px 0 0", fontSize: 13.5, color: textMuted }}>
                      {item.highlight}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {((profile.lookingForRoles?.length ?? 0) > 0 || (profile.skills?.length ?? 0) > 0) && (
          <section
            style={{
              backgroundColor: cardBg,
              border: `1px solid ${borderCol}`,
              borderRadius: 20,
              padding: 26,
            }}
          >
            {(profile.lookingForRoles?.length ?? 0) > 0 && (
              <div style={{ marginBottom: (profile.skills?.length ?? 0) > 0 ? 18 : 0 }}>
                <h2 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 8px" }}>
                  Looking for co-founder
                </h2>
                <p style={{ margin: "0 0 6px", fontWeight: 600, fontSize: 14 }}>
                  {profile.lookingForRoles!.join(" · ")}
                </p>
                {profile.lookingForNote && (
                  <p style={{ margin: 0, fontSize: 13.5, color: textMuted }}>
                    {profile.lookingForNote}
                  </p>
                )}
              </div>
            )}

            {(profile.skills?.length ?? 0) > 0 && (
              <div>
                <h3 style={{ fontSize: 13, fontWeight: 700, margin: "0 0 8px", color: textMuted }}>
                  Skills
                </h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {profile.skills!.map((skill) => (
                    <span
                      key={skill}
                      style={{
                        border: `1px solid ${borderCol}`,
                        backgroundColor: pageBg,
                        borderRadius: 8,
                        padding: "4px 10px",
                        fontSize: 12,
                      }}
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
