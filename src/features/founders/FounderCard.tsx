"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { FounderProfileDto } from "./types";

const VERTICAL_STYLES: Record<
  string,
  { bar: string; chipBg: string; chipText: string; chipBorder: string; avatarTint: string }
> = {
  FinTech: {
    bar: "from-[#157A52] to-[#2BB584]",
    chipBg: "bg-[#E3F4EC]",
    chipText: "text-[#157A52]",
    chipBorder: "border-[#C2E7D5]",
    avatarTint: "from-[#EAF7F1] to-[#D8EFE4] text-[#157A52]",
  },
  EdTech: {
    bar: "from-[#2D55D6] to-[#5B7FFF]",
    chipBg: "bg-[#EAEFFF]",
    chipText: "text-[#2D55D6]",
    chipBorder: "border-[#CBD7FF]",
    avatarTint: "from-[#EEF2FF] to-[#DDE6FF] text-[#2D55D6]",
  },
  "AI & SaaS": {
    bar: "from-[#6347D9] to-[#8C70FF]",
    chipBg: "bg-[#F0ECFF]",
    chipText: "text-[#5B3FD1]",
    chipBorder: "border-[#DDD3FF]",
    avatarTint: "from-[#F3F0FF] to-[#E6DFFF] text-[#5B3FD1]",
  },
  HealthTech: {
    bar: "from-[#C44B3A] to-[#E37261]",
    chipBg: "bg-[#FDECE9]",
    chipText: "text-[#B83E2D]",
    chipBorder: "border-[#F7CBC4]",
    avatarTint: "from-[#FEF1EE] to-[#FBDED9] text-[#B83E2D]",
  },
  "Climate & EV": {
    bar: "from-[#1B7B66] to-[#34A88F]",
    chipBg: "bg-[#E4F4F0]",
    chipText: "text-[#176E5B]",
    chipBorder: "border-[#BFE5DC]",
    avatarTint: "from-[#EAF7F4] to-[#D6EFE9] text-[#176E5B]",
  },
  AgriTech: {
    bar: "from-[#2C7A4B] to-[#4CA66E]",
    chipBg: "bg-[#E7F4EC]",
    chipText: "text-[#266E43]",
    chipBorder: "border-[#C5E4D0]",
    avatarTint: "from-[#ECF7F0] to-[#DAEEDF] text-[#266E43]",
  },
  Logistics: {
    bar: "from-[#B56A1B] to-[#DE8E38]",
    chipBg: "bg-[#FDF2E4]",
    chipText: "text-[#A35E14]",
    chipBorder: "border-[#F4D9B5]",
    avatarTint: "from-[#FEF6EB] to-[#F9E7CE] text-[#A35E14]",
  },
  "Consumer & D2C": {
    bar: "from-[#A8426E] to-[#D46595]",
    chipBg: "bg-[#FCEBF2]",
    chipText: "text-[#9B3963]",
    chipBorder: "border-[#F3C9DB]",
    avatarTint: "from-[#FDF0F5] to-[#F8DCE8] text-[#9B3963]",
  },
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function shortCommitment(c: string): string {
  if (c.startsWith("Full-time")) return "Full-time";
  if (c.startsWith("Transitioning")) return "30–90d";
  return "Part-time";
}

interface FounderCardProps {
  founder: FounderProfileDto;
  onInspect: () => void;
  onPitch: () => void;
  onOpenChat: () => void;
}

export function FounderCard({
  founder,
  onInspect,
  onPitch,
  onOpenChat,
}: FounderCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const style = VERTICAL_STYLES[founder.primaryVertical] ?? {
    bar: "from-[#8E6B32] to-[#C29B51]",
    chipBg: "bg-[#F4ECE0]",
    chipText: "text-[#7B5B27]",
    chipBorder: "border-[#D9C7A7]",
    avatarTint: "from-[#F6F0E4] to-[#EBE0CE] text-[#8E6B32]",
  };

  const primaryProof = founder.tractionCards?.[0];
  const proofTitle = primaryProof?.title || founder.headline || "Active S.A.N.K.A.L.P. Builder";
  const proofMetric = primaryProof?.metric || "";
  const verified = Boolean(founder.verifiedSources?.sankalpVerified);
  const showAvatarImg = Boolean(founder.avatarUrl && !imgFailed);

  return (
    <article
      onClick={onInspect}
      className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[#E9E3D8] bg-white shadow-[0_2px_10px_rgba(24,26,31,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D9C7A7] hover:shadow-[0_12px_28px_rgba(142,107,50,0.09)]"
    >
      {/* Refined 2.5px vertical-tinted editorial top accent */}
      <div className={`h-[3px] w-full bg-gradient-to-r ${style.bar}`} />

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Top Row: Portrait Avatar + Name/Meta + Mint % Fit Pill */}
        <div className="flex items-start gap-3.5">
          <div className="relative shrink-0">
            <div
              className={`flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center overflow-hidden rounded-2xl border border-[#E9E3D8] bg-gradient-to-br text-base font-bold tracking-tight ${style.avatarTint}`}
            >
              {showAvatarImg ? (
                <img
                  src={founder.avatarUrl}
                  alt={founder.fullName}
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                initialsOf(founder.fullName)
              )}
            </div>
            {verified && (
              <span
                title="SANKALP Verified Builder"
                className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#157A52] text-white shadow-sm"
              >
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.5} />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-[16px] font-bold tracking-tight text-[#181A1F] group-hover:text-[#7B5B27] transition-colors">
                  {founder.fullName}
                </h3>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#565C68]">
                  <span className="font-medium">{founder.archetype}</span>
                  <span className="text-[#D4CEC3]">·</span>
                  <span className="inline-flex items-center gap-0.5 text-[#707784]">
                    <MapPin className="h-3 w-3" />
                    {founder.city || "India"}
                  </span>
                </div>
              </div>

              {founder.compatibility && (
                <span className="shrink-0 rounded-full bg-[#E3F4EC] px-2.5 py-1 text-[11.5px] font-bold text-[#157A52] ring-1 ring-[#C2E7D5] tabular-nums">
                  {founder.compatibility.total}% fit
                </span>
              )}
            </div>

            {/* Structured Domain + Commitment + Stage Pills */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.chipBg} ${style.chipText} ${style.chipBorder}`}
              >
                {founder.primaryVertical}
              </span>
              <span className="rounded-full border border-[#E9E3D8] bg-[#F7F5F0] px-2.5 py-0.5 text-[11px] font-medium text-[#3E4450]">
                {shortCommitment(founder.commitment)}
              </span>
              <span className="rounded-full border border-[#E9E3D8] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#565C68]">
                {founder.stage}
              </span>
              {founder.isSample && (
                <span className="rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8E6B32]">
                  Sample
                </span>
              )}
              {founder.isCommunityBuilder && !founder.isSample && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[10.5px] font-semibold text-[#7B5B27]">
                  <UserCheck className="h-2.5 w-2.5" />
                  SANKALP Member
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Concise Thesis / Headline */}
        {(founder.thesis || founder.headline) && (
          <p className="mt-3.5 line-clamp-2 text-[13px] leading-relaxed text-[#4B525E]">
            {founder.thesis || founder.headline}
          </p>
        )}

        {/* Framed Editorial Proof-of-Work Strip */}
        <div className="mt-3.5 rounded-xl border border-[#EAE4D9] bg-[#FAF8F3] px-3.5 py-2.5">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#157A52]" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-xs font-semibold text-[#181A1F] line-clamp-1">
                  <span className="font-bold text-[#157A52]">Proof: </span>
                  {proofTitle}
                </span>
                {proofMetric && (
                  <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#8E6B32] ring-1 ring-[#E9E3D8]">
                    {proofMetric}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Compatibility Summary Micro-Signal */}
        {founder.compatibility?.summary && (
          <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-medium text-[#8E6B32]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{founder.compatibility.summary}</span>
          </div>
        )}

        {/* Action Footer */}
        <div
          className="mt-4 flex items-center justify-between gap-2 border-t border-[#F0EBE1] pt-3.5"
          onClick={(e) => e.stopPropagation()}
        >
          {founder.isSample ? (
            <span className="text-xs font-medium text-[#868C98]">
              Preview profile
            </span>
          ) : founder.pitchState?.status === "accepted" ? (
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F4EC] px-3 py-1.5 text-xs font-semibold text-[#157A52] hover:bg-[#d3eddf]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Matched · Chat
            </button>
          ) : founder.pitchState?.status === "pending" ? (
            <span className="inline-flex items-center rounded-full bg-[#F4ECE0] px-3 py-1 text-xs font-semibold text-[#7B5B27]">
              {founder.pitchState.direction === "sent" ? "Pitch sent" : "Incoming pitch"}
            </span>
          ) : (
            <button
              type="button"
              onClick={onPitch}
              className="rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#8E6B32] transition-colors hover:bg-[#F4ECE0]"
            >
              Send pitch
            </button>
          )}

          <button
            type="button"
            onClick={onInspect}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#7B5B27] active:scale-[0.98]"
          >
            <span>View profile</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
