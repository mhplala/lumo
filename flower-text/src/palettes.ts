import type { HighlightType } from "./types";

export interface Palette {
  name: string;
  primary: string;
  accent: string;
  stroke: string;
  captionBg: string;
  textBase: string;
}

const PALETTES: Record<string, Palette> = {
  fireGold: {
    name: "Fire & Gold",
    primary: "#FF4757",
    accent: "#FFC312",
    stroke: "#1A0F0A",
    captionBg: "rgba(255,71,87,0.12)",
    textBase: "#FFFFFF",
  },
  coralSunset: {
    name: "Coral Sunset",
    primary: "#FF6B6B",
    accent: "#FFD93D",
    stroke: "#2D1B2E",
    captionBg: "rgba(255,107,107,0.12)",
    textBase: "#FFFFFF",
  },
  electricCyan: {
    name: "Electric Cyan",
    primary: "#4ECDC4",
    accent: "#FFE66D",
    stroke: "#0E2431",
    captionBg: "rgba(78,205,196,0.12)",
    textBase: "#FFFFFF",
  },
  midnightEmerald: {
    name: "Midnight Emerald",
    primary: "#2ECC71",
    accent: "#F9CA24",
    stroke: "#0A1A10",
    captionBg: "rgba(46,204,113,0.12)",
    textBase: "#FFFFFF",
  },
  lavenderNeon: {
    name: "Lavender Neon",
    primary: "#E0C3FC",
    accent: "#F5B7B1",
    stroke: "#12101A",
    captionBg: "rgba(224,195,252,0.1)",
    textBase: "#FFFFFF",
  },
  monoRed: {
    name: "Mono + Red",
    primary: "#FFFFFF",
    accent: "#FF0050",
    stroke: "#333333",
    captionBg: "rgba(255,0,80,0.08)",
    textBase: "#FFFFFF",
  },
};

const TYPE_PALETTE_MAP: Record<HighlightType, string> = {
  dance: "fireGold",
  climax: "fireGold",
  entrance: "midnightEmerald",
  reaction: "coralSunset",
  comedy: "coralSunset",
  product: "electricCyan",
  game: "fireGold",
  unknown: "monoRed",
};

export function getPalette(type: HighlightType): Palette {
  return PALETTES[TYPE_PALETTE_MAP[type]] ?? PALETTES.monoRed;
}
