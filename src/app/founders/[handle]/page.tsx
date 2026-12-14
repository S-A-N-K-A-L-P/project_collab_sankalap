import { notFound } from "next/navigation";
import dbConnect from "@/lib/mongodb";
import FounderProfile from "@/models/FounderProfile";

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

interface EducationItem {
  institution: string;
  degree?: string;
  year?: string;
}

interface DossierRecord {
  handle: string;
  fullName: string;
  headline?: string;
  city?: string;
  remoteOk?: boolean;
  archetype: string;
  yearsExperience?: number;
  primaryVertical: string;
  secondaryVerticals?: string[];
  subDomainTags?: string[];
  startupName?: string;
  thesis?: string;
  stage?: string;
  commitment?: string;
  lookingForRoles?: string[];
  lookingForNote?: string;
  equityRange?: string;
  tractionCards?: TractionItem[];
  experience?: ExperienceItem[];
  education?: EducationItem[];
  skills?: string[];
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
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
  await dbConnect();
  const profile = (await FounderProfile.findOneAndUpdate(
    { handle: handle.toLowerCase().trim(), isListed: true },
    { $inc: { dossierViews: 1 } },
    { new: true }
  )
    .select("-stealthDomains")
    .lean()) as DossierRecord | null;

  if (!profile) {
    notFound();
  }

  const isLight =
    profile.themeId === "alabaster" || profile.themeId === "swiss_minimal";
  const pageBg = isLight ? "#F7F4EE" : "#0C0E12";
  const cardBg = isLight ? "#FFFFFF" : "#151922";
  const textPrimary = isLight ? "#12151C" : "#F5F2EB";
  const textMuted = isLight ? "#555B68" : "#9BA3B4";
  const borderCol = isLight ? "#E2DDD2" : "#242B38";
  const accent =
    profile.themeId === "fintech_ledger" ? "#1F7A5C" : "#C8A96E";

  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: pageBg,
        color: textPrimary,
        padding: "40px 20px",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 24,
            fontSize: 12,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: accent,
          }}
        >
          <span>Sankalp Founders · Executive Dossier</span>
          <span>@{profile.handle}</span>
        </div>

        <section
          style={{
            backgroundColor: cardBg,
            border: `1px solid ${borderCol}`,
            borderRadius: 20,
            padding: 32,
            marginBottom: 20,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            <span
              style={{
                backgroundColor: `${accent}22`,
                color: accent,
                border: `1px solid ${accent}66`,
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
          </div>

          <h1 style={{ fontSize: 34, margin: "0 0 8px", fontWeight: 700 }}>
            {profile.fullName}
          </h1>
          {profile.headline && (
            <p style={{ fontSize: 17, color: textMuted, margin: "0 0 18px" }}>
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
                marginTop: 22,
                paddingTop: 20,
                borderTop: `1px solid ${borderCol}`,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: accent,
                  marginBottom: 8,
                }}
              >
                Startup Thesis {profile.startupName ? `· ${profile.startupName}` : ""}
              </div>
              <p style={{ margin: 0, lineHeight: 1.65, fontSize: 15 }}>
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
              padding: 28,
              marginBottom: 20,
            }}
          >
            <h2
              style={{
                fontSize: 12,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: accent,
                margin: "0 0 16px",
              }}
            >
              Proof of Work & Traction
            </h2>
            <div style={{ display: "grid", gap: 12 }}>
              {profile.tractionCards!.map((card) => (
                <div
                  key={card.id}
                  style={{
                    border: `1px solid ${borderCol}`,
                    borderRadius: 14,
                    padding: 16,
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
                    <strong>{card.title}</strong>
                    {card.metric && (
                      <span style={{ color: accent, fontSize: 13, fontWeight: 600 }}>
                        {card.metric}
                      </span>
                    )}
                  </div>
                  {card.description && (
                    <p style={{ margin: "6px 0 0", fontSize: 14, color: textMuted }}>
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
              padding: 28,
              marginBottom: 20,
            }}
          >
            <h2
              style={{
                fontSize: 12,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: accent,
                margin: "0 0 16px",
              }}
            >
              Operating Experience
            </h2>
            <div style={{ display: "grid", gap: 14 }}>
              {profile.experience!.map((item, idx) => (
                <div key={`${item.company}-${idx}`}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong>
                      {item.role} · {item.company}
                    </strong>
                    <span style={{ fontSize: 13, color: textMuted }}>{item.period}</span>
                  </div>
                  {item.highlight && (
                    <p style={{ margin: "4px 0 0", fontSize: 14, color: textMuted }}>
                      {item.highlight}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {(profile.lookingForRoles?.length ?? 0) > 0 && (
          <section
            style={{
              backgroundColor: cardBg,
              border: `1px solid ${borderCol}`,
              borderRadius: 20,
              padding: 28,
            }}
          >
            <h2
              style={{
                fontSize: 12,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: accent,
                margin: "0 0 12px",
              }}
            >
              Looking For Co-Founder
            </h2>
            <p style={{ margin: "0 0 8px", fontWeight: 600 }}>
              {profile.lookingForRoles!.join(" · ")}
            </p>
            {profile.lookingForNote && (
              <p style={{ margin: 0, fontSize: 14, color: textMuted }}>
                {profile.lookingForNote}
              </p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
