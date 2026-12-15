"use client";

import { useState } from "react";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { FounderProfileDto } from "./types";
import {
  getVerticalVisual,
  initialsOf,
  resolveFounderPhotos,
  shortCommitment,
} from "./founderMedia";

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
  const [heroFailed, setHeroFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const style = getVerticalVisual(founder.primaryVertical);
  const photos = resolveFounderPhotos(founder);
  const heroPhoto = !heroFailed ? photos[0] : undefined;
  const avatarPhoto = !avatarFailed ? founder.avatarUrl : undefined;

  const primaryProof = founder.tractionCards?.[0];
  const proofTitle = primaryProof?.title || founder.headline || "Active S.A.N.K.A.L.P. Builder";
  const proofMetric = primaryProof?.metric || "";
  const verified = Boolean(founder.verifiedSources?.sankalpVerified);

  return (
    <article
      onClick={onInspect}
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E9E3D8] bg-white shadow-[0_2px_12px_rgba(24,26,31,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D9C7A7] hover:shadow-[0_14px_30px_rgba(142,107,50,0.10)]"
    >
      {/* Photo-First Editorial Hero Header */}
      <div className="relative h-36 w-full overflow-hidden sm:h-40">
        {heroPhoto ? (
          <>
            <img
              src={heroPhoto}
              alt={founder.fullName}
              onError={() => setHeroFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#121318]/80 via-[#121318]/20 to-black/15" />
          </>
        ) : (
          <div
            className={`relative h-full w-full bg-gradient-to-br ${style.studioGradient}`}
            style={{ backgroundImage: `${style.studioGlow}` }}
          >
            {/* Subtle architectural editorial monogram backdrop */}
            <div
              className="pointer-events-none absolute -right-3 -bottom-6 select-none font-serif text-[104px] font-bold leading-none tracking-tighter opacity-[0.11]"
              style={{ color: style.studioAccent }}
            >
              {initialsOf(founder.fullName)}
            </div>
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
          </div>
        )}

        {/* Top Floating Signals (strictly 2 clean badges — no pill overcrowding) */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-white/92 px-2.5 py-0.5 text-[11px] font-bold text-[#181A1F] shadow-xs backdrop-blur-sm">
              {founder.primaryVertical}
            </span>
            {founder.isSample && (
              <span className="rounded-full bg-[#8E6B32]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                Sample
              </span>
            )}
            {photos.length > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                <Camera className="h-2.5 w-2.5" />
                {photos.length}
              </span>
            )}
          </div>

          {founder.compatibility && (
            <span className="shrink-0 rounded-full bg-[#E3F4EC]/95 px-2.5 py-0.5 text-[11.5px] font-bold text-[#157A52] shadow-xs ring-1 ring-[#C2E7D5] backdrop-blur-sm tabular-nums">
              {founder.compatibility.total}% fit
            </span>
          )}
        </div>

        {/* Bottom Identity Lockup Overlapping Photo */}
        <div className="absolute inset-x-3.5 bottom-3 flex items-end gap-3">
          <div className="relative shrink-0">
            <div
              className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/95 bg-gradient-to-br text-sm font-bold shadow-md ${style.avatarTint}`}
            >
              {avatarPhoto ? (
                <img
                  src={avatarPhoto}
                  alt={founder.fullName}
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                initialsOf(founder.fullName)
              )}
            </div>
            {verified && (
              <span
                title="SANKALP Verified Builder"
                className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 border-white bg-[#157A52] text-white shadow-xs"
              >
                <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={2.75} />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 pb-0.5">
            <h3 className="truncate text-[16px] font-bold tracking-tight text-white drop-shadow-xs">
              {founder.fullName}
            </h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-white/85">
              <span className="truncate font-medium">{founder.archetype}</span>
              <span className="opacity-50">·</span>
              <span className="inline-flex shrink-0 items-center gap-0.5">
                <MapPin className="h-3 w-3" />
                {founder.city || "India"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Crisp Lower Content Body */}
      <div className="flex flex-1 flex-col p-4">
        {/* Clean Single-Line Metadata Row (replaces 4 stacked micro-pills) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#565C68]">
          <div className="flex items-center gap-1.5 font-medium">
            <span>{shortCommitment(founder.commitment)}</span>
            <span className="text-[#D4CEC3]">·</span>
            <span>{founder.stage}</span>
          </div>
          {!founder.isSample && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F4ECE0] px-2 py-0.5 text-[10.5px] font-semibold text-[#7B5B27]">
              <UserCheck className="h-2.5 w-2.5" />
              SANKALP
            </span>
          )}
        </div>

        {/* 2-Line Editorial Thesis (consistent height across cards) */}
        <p className="mt-2.5 line-clamp-2 min-h-[2.5rem] text-[13px] leading-relaxed text-[#4B525E]">
          {founder.thesis || founder.headline || "Building on S.A.N.K.A.L.P."}
        </p>

        {/* Pixel-Aligned 2-Row Proof-of-Work Strip */}
        <div className="mt-3 rounded-xl border border-[#EAE4D9] bg-[#FAF8F3] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#157A52]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              Verified Proof
            </span>
            {proofMetric && (
              <span className="max-w-[58%] truncate rounded-md bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#8E6B32] ring-1 ring-[#E9E3D8]">
                {proofMetric}
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-xs font-semibold text-[#181A1F]">{proofTitle}</p>
        </div>

        {/* Compatibility Sparkle Highlight */}
        {founder.compatibility?.summary && (
          <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-medium text-[#8E6B32]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{founder.compatibility.summary}</span>
          </div>
        )}

        {/* Action Footer Pinned Cleanly to Bottom */}
        <div
          className="mt-auto flex items-center justify-between gap-2 border-t border-[#F0EBE1] pt-3.5"
          onClick={(e) => e.stopPropagation()}
        >
          {founder.isSample ? (
            <span className="text-xs font-medium text-[#868C98]">Preview profile</span>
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
