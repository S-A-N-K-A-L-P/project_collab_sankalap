"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "framer-motion";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  HeartHandshake,
  MapPin,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { FounderProfileDto } from "./types";
import {
  getVerticalVisual,
  initialsOf,
  resolveFounderPhotos,
  shortCommitment,
} from "./founderMedia";

interface FounderSwipeDeckProps {
  founders: FounderProfileDto[];
  onInspect: (founder: FounderProfileDto) => void;
  onPitch: (founder: FounderProfileDto) => void;
  onNotify?: (msg: string) => void;
}

const SWIPE_OFFSET_THRESHOLD = 105;
const SWIPE_VELOCITY_THRESHOLD = 520;

export function FounderSwipeDeck({
  founders,
  onInspect,
  onPitch,
  onNotify,
}: FounderSwipeDeckProps) {
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<Array<{ idx: number; dir: "left" | "right" }>>([]);
  const [exitDir, setExitDir] = useState<"left" | "right">("right");

  // Reset deck cleanly when vertical/search filter changes the list length or top item
  const firstId = founders[0]?.userId ?? "";
  useEffect(() => {
    setIndex(0);
    setHistory([]);
  }, [firstId, founders.length]);

  const activeFounder = founders[index] ?? null;
  const nextFounder = founders[index + 1] ?? null;

  const commitSwipe = useCallback(
    (dir: "left" | "right") => {
      if (!activeFounder) return;
      setExitDir(dir);
      setHistory((prev) => [...prev, { idx: index, dir }]);
      setIndex((i) => i + 1);

      if (dir === "right") {
        if (activeFounder.isSample) {
          onNotify?.(
            "Sample preview swiped! Pitch real S.A.N.K.A.L.P. founders or open full profile."
          );
        } else {
          onPitch(activeFounder);
        }
      }
    },
    [activeFounder, index, onNotify, onPitch]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setIndex(last.idx);
      return prev.slice(0, -1);
    });
  }, []);

  // Desktop keyboard shortcuts (← Pass, → Pitch, Backspace/Z Undo)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        commitSwipe("left");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        commitSwipe("right");
      } else if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commitSwipe, handleUndo]);

  if (!activeFounder) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-[#E9E3D8] bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4ECE0] text-[#8E6B32]">
          <Sparkles className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-bold text-[#181A1F]">
          You&apos;ve reviewed all {founders.length} founders in this room
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#565C68]">
          Switch vertical chips above to explore other domains, or rewind the deck to take another look.
        </p>
        <div className="mt-5 flex justify-center gap-2.5">
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-white px-4 py-2 text-xs font-semibold text-[#7B5B27] hover:bg-[#FBF7EE]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Undo last
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setHistory([]);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8E6B32] px-5 py-2 text-xs font-semibold text-white hover:bg-[#7B5B27]"
          >
            Restart deck
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col items-center">
      {/* Top Deck Progress Bar */}
      <div className="mb-3 flex w-full items-center justify-between px-1 text-[11.5px] text-[#565C68]">
        <span className="font-bold uppercase tracking-wider text-[#8E6B32] tabular-nums">
          Profile {Math.min(index + 1, founders.length)} of {founders.length}
        </span>
        <span className="hidden sm:inline text-[#868C98]">
          Drag card or use ← / → keys
        </span>
        <span className="sm:hidden text-[#868C98]">Swipe left to pass · right to pitch</span>
      </div>

      {/* Stacked Card Stage */}
      <div className="relative h-[545px] w-full select-none sm:h-[575px]">
        {/* Peeking Next Card Behind */}
        {nextFounder && (
          <div className="pointer-events-none absolute inset-0 translate-y-3 scale-[0.955] overflow-hidden rounded-[28px] border border-[#E9E3D8] bg-white opacity-70 shadow-sm transition-transform duration-300">
            <div
              className={`h-[310px] w-full bg-gradient-to-br sm:h-[330px] ${
                getVerticalVisual(nextFounder.primaryVertical).studioGradient
              }`}
            />
          </div>
        )}

        {/* Active Interactive Draggable Card */}
        <AnimatePresence mode="popLayout" custom={exitDir}>
          <SwipeableFounderCard
            key={activeFounder.userId}
            founder={activeFounder}
            exitDir={exitDir}
            onSwipe={commitSwipe}
            onInspect={() => onInspect(activeFounder)}
          />
        </AnimatePresence>
      </div>

      {/* Tactile Bottom Action Controls */}
      <div className="mt-5 flex items-center justify-center gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0}
          aria-label="Undo last swipe"
          title="Undo last swipe"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E9E3D8] bg-white text-[#7B5B27] shadow-xs transition-all hover:border-[#D9C7A7] hover:bg-[#FBF7EE] active:scale-95 disabled:opacity-35"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => commitSwipe("left")}
          aria-label="Pass founder"
          title="Pass (Left Arrow)"
          className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E9E3D8] bg-white text-[#565C68] shadow-sm transition-all hover:border-red-200 hover:bg-red-50 hover:text-red-600 active:scale-95"
        >
          <X className="h-6 w-6" strokeWidth={2.25} />
        </button>

        <button
          type="button"
          onClick={() => onInspect(activeFounder)}
          aria-label="Inspect full dossier"
          title="Inspect full dossier"
          className="flex h-12 items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-white px-4 text-xs font-semibold text-[#181A1F] shadow-xs transition-all hover:bg-[#FBF7EE] active:scale-95"
        >
          <Eye className="h-4 w-4 text-[#8E6B32]" />
          <span>Dossier</span>
        </button>

        <button
          type="button"
          onClick={() => commitSwipe("right")}
          aria-label="Pitch founder"
          title="Send focused pitch (Right Arrow)"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#8E6B32] text-white shadow-md shadow-[#8E6B32]/25 transition-all hover:bg-[#7B5B27] active:scale-95"
        >
          <HeartHandshake className="h-6 w-6" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

function SwipeableFounderCard({
  founder,
  exitDir,
  onSwipe,
  onInspect,
}: {
  founder: FounderProfileDto;
  exitDir: "left" | "right";
  onSwipe: (dir: "left" | "right") => void;
  onInspect: () => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-11, 0, 11]);
  const pitchStampOpacity = useTransform(x, [35, 115], [0, 1]);
  const passStampOpacity = useTransform(x, [-35, -115], [0, 1]);

  const photos = resolveFounderPhotos(founder);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const validPhotos = photos.filter((u) => !failedUrls[u]);
  const currentPhoto = validPhotos[photoIdx % Math.max(1, validPhotos.length)];

  const style = getVerticalVisual(founder.primaryVertical);
  const verified = Boolean(founder.verifiedSources?.sankalpVerified);
  const primaryProof = founder.tractionCards?.[0];
  const proofTitle = primaryProof?.title || founder.headline || "Active S.A.N.K.A.L.P. Builder";

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x > SWIPE_OFFSET_THRESHOLD || info.velocity.x > SWIPE_VELOCITY_THRESHOLD) {
      onSwipe("right");
    } else if (
      info.offset.x < -SWIPE_OFFSET_THRESHOLD ||
      info.velocity.x < -SWIPE_VELOCITY_THRESHOLD
    ) {
      onSwipe("left");
    }
  };

  return (
    <motion.article
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.96, opacity: 0, y: 12 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{
        x: exitDir === "right" ? 420 : -420,
        rotate: exitDir === "right" ? 18 : -18,
        opacity: 0,
        transition: { duration: 0.24, ease: "easeOut" },
      }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      className="absolute inset-0 flex cursor-grab flex-col overflow-hidden rounded-[28px] border border-[#E9E3D8] bg-white shadow-[0_18px_40px_rgba(24,26,31,0.10)] active:cursor-grabbing"
    >
      {/* Tall Editorial Portrait / Photo Canvas */}
      <div className="relative h-[305px] w-full shrink-0 overflow-hidden sm:h-[330px]">
        {currentPhoto ? (
          <>
            <img
              src={currentPhoto}
              alt={founder.fullName}
              draggable={false}
              onError={() =>
                setFailedUrls((prev) => ({ ...prev, [currentPhoto]: true }))
              }
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111318]/90 via-[#111318]/20 to-black/20" />
          </>
        ) : (
          <div
            className={`relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${style.studioGradient}`}
            style={{ backgroundImage: style.studioGlow }}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />
            <div
              className={`flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-white/80 bg-gradient-to-br text-3xl font-bold shadow-xl ${style.avatarTint}`}
            >
              {initialsOf(founder.fullName)}
            </div>
            <span className="mt-3 rounded-full bg-white/12 px-3 py-1 text-[11px] font-medium text-white/85 backdrop-blur-sm">
              {founder.primaryVertical} · {founder.archetype}
            </span>
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
          </div>
        )}

        {/* Story-Style Multi-Photo Progress Dots & Tap Zones */}
        {validPhotos.length > 1 && (
          <>
            <div className="absolute inset-x-4 top-2.5 z-20 flex gap-1.5">
              {validPhotos.map((u, i) => (
                <div
                  key={u}
                  className={`h-1 flex-1 rounded-full transition-all ${
                    i === photoIdx % validPhotos.length ? "bg-white" : "bg-white/35"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={(e) => {
                e.stopPropagation();
                setPhotoIdx((p) => (p - 1 + validPhotos.length) % validPhotos.length);
              }}
              className="absolute inset-y-12 left-0 z-10 flex w-1/3 items-center justify-start pl-2 opacity-0 transition-opacity hover:opacity-100"
            >
              <span className="rounded-full bg-black/45 p-1.5 text-white backdrop-blur-xs">
                <ChevronLeft className="h-4 w-4" />
              </span>
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={(e) => {
                e.stopPropagation();
                setPhotoIdx((p) => (p + 1) % validPhotos.length);
              }}
              className="absolute inset-y-12 right-0 z-10 flex w-1/3 items-center justify-end pr-2 opacity-0 transition-opacity hover:opacity-100"
            >
              <span className="rounded-full bg-black/45 p-1.5 text-white backdrop-blur-xs">
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          </>
        )}

        {/* Directional Drag Stamps */}
        <motion.div
          style={{ opacity: pitchStampOpacity }}
          className="pointer-events-none absolute left-5 top-14 z-20 -rotate-12 rounded-xl border-2 border-[#34D399] bg-[#157A52]/90 px-3.5 py-1 text-sm font-extrabold tracking-widest text-white shadow-lg"
        >
          PITCH →
        </motion.div>
        <motion.div
          style={{ opacity: passStampOpacity }}
          className="pointer-events-none absolute right-5 top-14 z-20 rotate-12 rounded-xl border-2 border-white/80 bg-black/65 px-3.5 py-1 text-sm font-extrabold tracking-widest text-white shadow-lg"
        >
          PASS
        </motion.div>

        {/* Top Floating Pills (Vertical + Mint Fit Score) */}
        <div className="absolute inset-x-4 top-5 z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-white/92 px-3 py-1 text-xs font-bold text-[#181A1F] shadow-xs backdrop-blur-sm">
              {founder.primaryVertical}
            </span>
            {founder.isSample && (
              <span className="rounded-full bg-[#8E6B32]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                Sample
              </span>
            )}
          </div>
          {founder.compatibility && (
            <span className="rounded-full bg-[#E3F4EC]/95 px-3 py-1 text-xs font-bold text-[#157A52] ring-1 ring-[#C2E7D5] tabular-nums shadow-xs">
              {founder.compatibility.total}% fit
            </span>
          )}
        </div>

        {/* Bottom Editorial Identity Overlay */}
        <div className="absolute inset-x-5 bottom-4 z-10 text-white">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-2xl font-bold tracking-tight drop-shadow-xs">
              {founder.fullName}
            </h2>
            {verified && (
              <span
                title="SANKALP Verified Builder"
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#157A52] text-white ring-2 ring-white/85"
              >
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.75} />
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-white/90">
            <span className="font-semibold">{founder.archetype}</span>
            <span className="opacity-55">·</span>
            <span>{shortCommitment(founder.commitment)}</span>
            <span className="opacity-55">·</span>
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="h-3 w-3" />
              {founder.city || "India"}
            </span>
          </div>
        </div>
      </div>

      {/* Lower Warm-Editorial Dossier Details */}
      <div
        onClick={onInspect}
        className="flex flex-1 cursor-pointer flex-col justify-between p-4 sm:p-5"
      >
        <div>
          <p className="line-clamp-2 text-[13px] leading-relaxed text-[#3E4450]">
            {founder.thesis || founder.headline || "Building high-impact products on S.A.N.K.A.L.P."}
          </p>

          {/* Structured Proof-of-Work Box */}
          <div className="mt-3 rounded-xl border border-[#EAE4D9] bg-[#FAF8F3] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider text-[#157A52]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified Proof
              </span>
              {primaryProof?.metric && (
                <span className="max-w-[55%] truncate rounded-md bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#8E6B32] ring-1 ring-[#E9E3D8]">
                  {primaryProof.metric}
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs font-semibold text-[#181A1F]">{proofTitle}</p>
          </div>
        </div>

        {/* Bottom Skill Chips & Compatibility Insight */}
        <div className="mt-3 space-y-2">
          {(founder.skills || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {founder.skills.slice(0, 4).map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg border border-[#E9E3D8] bg-[#FAF8F3] px-2 py-0.5 text-[11px] font-medium text-[#3E4450]"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
          {founder.compatibility?.summary && (
            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#8E6B32]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{founder.compatibility.summary}</span>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}
