import { interpolate, useCurrentFrame } from "remotion";
import type { WordToken } from "../types";
import type { Palette } from "../palettes";

interface SlideRevealProps {
  words: WordToken[];
  palette: Palette;
  fontSize?: number;
  startFrame?: number;
  staggerFrames?: number;
  durationFrames?: number;
  style?: React.CSSProperties;
}

export const SlideReveal: React.FC<SlideRevealProps> = ({
  words, palette, fontSize = 50, startFrame = 0, staggerFrames = 5,
  durationFrames = 90, style,
}) => {
  const frame = useCurrentFrame();

  // Exit: slide out right + fade
  const exitStart = durationFrames - 15;
  const exitProgress = interpolate(frame, [exitStart, durationFrames], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  const exitOpacity = 1 - exitProgress;
  const exitX = exitProgress * 30;

  return (
    <div style={{
      display: "flex", flexWrap: "wrap", justifyContent: "center",
      alignItems: "baseline", gap: 8,
      opacity: exitOpacity, transform: `translateX(${exitX}px)`,
      ...style,
    }}>
      {words.map((word, i) => {
        const wordFrame = frame - startFrame - i * staggerFrames;
        const duration = 15; // slightly longer for smoother feel

        // Ease-out curve via power
        const raw = interpolate(wordFrame, [0, duration], [0, 1], {
          extrapolateLeft: "clamp", extrapolateRight: "clamp",
        });
        const eased = 1 - Math.pow(1 - raw, 3); // cubic ease-out

        const translateX = (1 - eased) * -40;
        const blur = (1 - eased) * 6;
        const opacity = interpolate(wordFrame, [0, duration * 0.5], [0, 1], {
          extrapolateLeft: "clamp", extrapolateRight: "clamp",
        });

        const color = word.isPop ? palette.primary : palette.textBase;
        const glowColor = word.isPop ? palette.primary : "transparent";

        return (
          <span key={i} style={{
            display: "inline-block",
            fontSize: word.isPop ? fontSize * 1.12 : fontSize,
            fontWeight: word.isPop ? 900 : 400,
            fontFamily: "'Bebas Neue', Inter, Helvetica, sans-serif",
            color, letterSpacing: 4,
            textShadow: `0 0 15px ${glowColor}40, 0 0 35px ${glowColor}20`,
            transform: `translateX(${translateX}px)`,
            filter: `blur(${blur}px)`,
            opacity,
          }}>
            {word.text}
          </span>
        );
      })}
    </div>
  );
};
