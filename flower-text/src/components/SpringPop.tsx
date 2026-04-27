import { spring, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { WordToken } from "../types";
import type { Palette } from "../palettes";

interface SpringPopProps {
  words: WordToken[];
  palette: Palette;
  fontSize?: number;
  startFrame?: number;
  staggerFrames?: number;
  /** total frames this text is visible — used for exit animation */
  durationFrames?: number;
  style?: React.CSSProperties;
}

export const SpringPop: React.FC<SpringPopProps> = ({
  words, palette, fontSize = 52, startFrame = 0, staggerFrames = 4,
  durationFrames = 90, style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Exit: fade + scale down in last 12 frames
  const exitStart = durationFrames - 12;
  const exitProgress = interpolate(frame, [exitStart, durationFrames], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  const exitOpacity = 1 - exitProgress;
  const exitScale = 1 - exitProgress * 0.15;

  return (
    <div style={{
      display: "flex", flexWrap: "wrap", justifyContent: "center",
      alignItems: "baseline", gap: 8,
      opacity: exitOpacity, transform: `scale(${exitScale})`,
      ...style,
    }}>
      {words.map((word, i) => {
        const wordFrame = frame - startFrame - i * staggerFrames;

        // Softer spring — lower damping = more bounce, lower stiffness = slower settle
        const scale = spring({
          frame: wordFrame, fps,
          config: { damping: 7, stiffness: 120, mass: 0.6 },
        });

        const opacity = interpolate(wordFrame, [0, 5], [0, 1], {
          extrapolateLeft: "clamp", extrapolateRight: "clamp",
        });

        // Subtle float after landing
        const settled = wordFrame > 20;
        const floatY = settled
          ? Math.sin((wordFrame - 20) * 0.08 + i * 0.5) * 2
          : 0;

        const wordFontSize = word.isPop ? fontSize * 1.2 : fontSize;
        const color = word.isPop ? palette.accent : palette.textBase;
        const s = 2;
        const textShadow = [
          `${-s}px ${-s}px 0 ${palette.stroke}`,
          `${s}px ${-s}px 0 ${palette.stroke}`,
          `${-s}px ${s}px 0 ${palette.stroke}`,
          `${s}px ${s}px 0 ${palette.stroke}`,
          `0 0 20px ${palette.primary}30`,
        ].join(", ");

        return (
          <span key={i} style={{
            display: "inline-block", fontSize: wordFontSize, fontWeight: 900,
            fontFamily: "'Bebas Neue', Inter, Helvetica, sans-serif",
            color, textShadow,
            transform: `scale(${scale}) translateY(${floatY}px)`,
            opacity, letterSpacing: 2,
          }}>
            {word.text}
          </span>
        );
      })}
    </div>
  );
};
