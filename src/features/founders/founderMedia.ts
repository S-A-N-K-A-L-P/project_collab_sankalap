import type { FounderProfileDto } from "./types";

export interface VerticalVisualTheme {
  bar: string;
  chipBg: string;
  chipText: string;
  chipBorder: string;
  avatarTint: string;
  /** Rich warm-editorial photo studio backdrop when founder has no uploaded cover photo */
  studioGradient: string;
  studioGlow: string;
  studioAccent: string;
}

export const VERTICAL_VISUALS: Record<string, VerticalVisualTheme> = {
  FinTech: {
    bar: "from-[#157A52] to-[#2BB584]",
    chipBg: "bg-[#E3F4EC]",
    chipText: "text-[#157A52]",
    chipBorder: "border-[#C2E7D5]",
    avatarTint: "from-[#EAF7F1] to-[#D8EFE4] text-[#157A52]",
    studioGradient: "from-[#12382B] via-[#1C4D3B] to-[#0E241C]",
    studioGlow: "radial-gradient(circle at 80% 20%, rgba(74, 222, 160, 0.28), transparent 55%)",
    studioAccent: "#5CD3A8",
  },
  EdTech: {
    bar: "from-[#2D55D6] to-[#5B7FFF]",
    chipBg: "bg-[#EAEFFF]",
    chipText: "text-[#2D55D6]",
    chipBorder: "border-[#CBD7FF]",
    avatarTint: "from-[#EEF2FF] to-[#DDE6FF] text-[#2D55D6]",
    studioGradient: "from-[#1A2954] via-[#263C7A] to-[#111B38]",
    studioGlow: "radial-gradient(circle at 82% 22%, rgba(129, 164, 255, 0.30), transparent 55%)",
    studioAccent: "#9BB5FF",
  },
  "AI & SaaS": {
    bar: "from-[#6347D9] to-[#8C70FF]",
    chipBg: "bg-[#F0ECFF]",
    chipText: "text-[#5B3FD1]",
    chipBorder: "border-[#DDD3FF]",
    avatarTint: "from-[#F3F0FF] to-[#E6DFFF] text-[#5B3FD1]",
    studioGradient: "from-[#221847] via-[#34246E] to-[#171030]",
    studioGlow: "radial-gradient(circle at 78% 18%, rgba(178, 152, 255, 0.32), transparent 55%)",
    studioAccent: "#C5B3FF",
  },
  HealthTech: {
    bar: "from-[#C44B3A] to-[#E37261]",
    chipBg: "bg-[#FDECE9]",
    chipText: "text-[#B83E2D]",
    chipBorder: "border-[#F7CBC4]",
    avatarTint: "from-[#FEF1EE] to-[#FBDED9] text-[#B83E2D]",
    studioGradient: "from-[#4A1C19] via-[#6E2A25] to-[#2E110F]",
    studioGlow: "radial-gradient(circle at 80% 20%, rgba(255, 162, 146, 0.28), transparent 55%)",
    studioAccent: "#F7A698",
  },
  "Climate & EV": {
    bar: "from-[#1B7B66] to-[#34A88F]",
    chipBg: "bg-[#E4F4F0]",
    chipText: "text-[#176E5B]",
    chipBorder: "border-[#BFE5DC]",
    avatarTint: "from-[#EAF7F4] to-[#D6EFE9] text-[#176E5B]",
    studioGradient: "from-[#133B34] via-[#1E594E] to-[#0D2622]",
    studioGlow: "radial-gradient(circle at 80% 22%, rgba(92, 214, 185, 0.28), transparent 55%)",
    studioAccent: "#6FD9C1",
  },
  AgriTech: {
    bar: "from-[#2C7A4B] to-[#4CA66E]",
    chipBg: "bg-[#E7F4EC]",
    chipText: "text-[#266E43]",
    chipBorder: "border-[#C5E4D0]",
    avatarTint: "from-[#ECF7F0] to-[#DAEEDF] text-[#266E43]",
    studioGradient: "from-[#1C3B24] via-[#2B5936] to-[#112416]",
    studioGlow: "radial-gradient(circle at 80% 22%, rgba(124, 219, 154, 0.28), transparent 55%)",
    studioAccent: "#8EE0A6",
  },
  Logistics: {
    bar: "from-[#B56A1B] to-[#DE8E38]",
    chipBg: "bg-[#FDF2E4]",
    chipText: "text-[#A35E14]",
    chipBorder: "border-[#F4D9B5]",
    avatarTint: "from-[#FEF6EB] to-[#F9E7CE] text-[#A35E14]",
    studioGradient: "from-[#422810] via-[#663F18] to-[#291808]",
    studioGlow: "radial-gradient(circle at 80% 22%, rgba(246, 183, 107, 0.30), transparent 55%)",
    studioAccent: "#F5C27D",
  },
  "Consumer & D2C": {
    bar: "from-[#A8426E] to-[#D46595]",
    chipBg: "bg-[#FCEBF2]",
    chipText: "text-[#9B3963]",
    chipBorder: "border-[#F3C9DB]",
    avatarTint: "from-[#FDF0F5] to-[#F8DCE8] text-[#9B3963]",
    studioGradient: "from-[#4A1A30] via-[#6E2848] to-[#2E0F1D]",
    studioGlow: "radial-gradient(circle at 80% 22%, rgba(245, 148, 189, 0.30), transparent 55%)",
    studioAccent: "#F2A0C2",
  },
};

export const DEFAULT_VISUAL: VerticalVisualTheme = {
  bar: "from-[#8E6B32] to-[#C29B51]",
  chipBg: "bg-[#F4ECE0]",
  chipText: "text-[#7B5B27]",
  chipBorder: "border-[#D9C7A7]",
  avatarTint: "from-[#F6F0E4] to-[#EBE0CE] text-[#8E6B32]",
  studioGradient: "from-[#3B2B15] via-[#5C4422] to-[#241A0C]",
  studioGlow: "radial-gradient(circle at 80% 22%, rgba(217, 199, 167, 0.32), transparent 55%)",
  studioAccent: "#E2C899",
};

export function getVerticalVisual(vertical: string): VerticalVisualTheme {
  return VERTICAL_VISUALS[vertical] ?? DEFAULT_VISUAL;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function shortCommitment(c: string): string {
  if (c.startsWith("Full-time")) return "Full-time";
  if (c.startsWith("Transitioning")) return "30–90d";
  return "Part-time";
}

/**
 * Resolves the ordered gallery of real photos for a founder card / swipe deck:
 * 1. Explicit Cloudinary coverPhotoUrl
 * 2. Explicit Cloudinary / GitHub avatarUrl
 * 3. Additional Cloudinary galleryPhotos[]
 * Deduplicated and filtered for non-empty URLs.
 */
export function resolveFounderPhotos(founder: FounderProfileDto): string[] {
  const list: string[] = [];
  const push = (url?: string) => {
    const clean = (url || "").trim();
    if (clean && /^https?:\/\//i.test(clean) && !list.includes(clean)) {
      list.push(clean);
    }
  };
  push(founder.coverPhotoUrl);
  push(founder.avatarUrl);
  for (const g of founder.galleryPhotos || []) push(g);
  return list;
}
