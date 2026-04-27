export type HighlightType =
  | "dance"
  | "climax"
  | "entrance"
  | "reaction"
  | "comedy"
  | "product"
  | "game"
  | "unknown";

export type AnimationStyle = "spring" | "slide" | "slam" | "karaoke";

export interface WordToken {
  text: string;
  isPop: boolean;
}

export interface Caption {
  startFrame: number;
  durationFrames: number;
  words: WordToken[];
}

export interface Segment {
  startFrame: number;
  durationFrames: number;
  type: HighlightType;
  score: number;
  title: {
    text: string;
    animation: AnimationStyle;
  };
  captions: Caption[];
  stickers: string[];
}

export interface FlowerTextProps {
  fps: number;
  width: number;
  height: number;
  totalDurationFrames: number;
  videoSrc: string;
  segments: Segment[];
}
