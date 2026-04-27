import { spring, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { WordToken } from "../types";
import type { Palette } from "../palettes";

interface DropSlamProps {
  words: WordToken[];
  palette: Palette;
  fontSize?: number;
  startFrame?: number;
  staggerFrames?: number;
  durationFrames?: number;
  style?: React.CSSProperties;
}

export const DropSlam: React.FC<DropSlamProps> = ({
  words, palette, fontSize = 60, startFrame = 0, staggerFrames = 5,
  durationFrames = 90, style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Exit animation
  const exitStart = durationFrames - 10;
  const exitProgress = interpolate(frame, [exitStart, durationFrames], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  const exitOpacity = 1 - exitProgress;

  const lastWordLand = startFrame + (words.length - 1) * staggerFrames + 8;
  const shakeFrame = frame - lastWordLand;
  const shakeDecay = Math.max(0, 1 - shakeFrame / 6);
  const shakeX = shakeFrame >= 0 && shakeFrame < 6 ? Math.sin(shakeFrame * 5) * 3 * shakeDecay : 0;
  const shakeY = shakeFrame >= 0 && shakeFrame < 6 ? Math.cos(shakeFrame * 6) * 2 * shakeDecay : 0;

  return (
    <div style={{
      display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline",
      gap: 8, transform: `translate(${shakeX}px, ${shakeY}px)`,
      opacity: exitOpacity, ...style,
    }}>
      {words.map((word, i) => {
        const wordFrame = frame - startFrame - i * staggerFrames;
        const drop = spring({ frame: wordFrame, fps, config: { damping: 6, stiffness: 100, mass: 0.8 } });
        const translateY = interpolate(drop, [0, 1], [-60, 0]);
        const scale = interpolate(drop, [0, 0.5, 1], [1.3, 0.92, 1]);
        const opacity = interpolate(wordFrame, [0, 3], [0, 1], {
          extrapolateLeft: "clamp", extrapolateRight: "clamp",
        });
        const wordFontSize = word.isPop ? fontSize * 1.2 : fontSize;
        const isGradient = word.isPop;

        const s = 4;
        const outerS = 6;
        const textShadow = [
          `${-s}px ${-s}px 0 ${palette.stroke}`, `${s}px ${-s}px 0 ${palette.stroke}`,
          `${-s}px ${s}px 0 ${palette.stroke}`, `${s}px ${s}px 0 ${palette.stroke}`,
          `${-outerS}px ${-outerS}px 0 ${palette.primary}`, `${outerS}px ${-outerS}px 0 ${palette.primary}`,
          `${-outerS}px ${outerS}px 0 ${palette.primary}`, `${outerS}px ${outerS}px 0 ${palette.primary}`,
        ].join(", ");

        const gradientStyle: React.CSSProperties = isGradient ? {
          background: `linear-gradient(180deg, ${palette.primary}, ${palette.accent})`,
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          WebkitTextStroke: `3px ${palette.stroke}`,
          paintOrder: "stroke fill" as any,
          filter: `drop-shadow(4px 4px 0 rgba(0,0,0,0.5))`,
        } : {};

        return (
          <span key={i} style={{
            display: "inline-block", fontSize: wordFontSize, fontWeight: 900,
            fontFamily: "Inter, Helvetica, sans-serif",
            color: palette.textBase, textShadow: isGradient ? "none" : textShadow,
            transform: `translateY(${translateY}px) scale(${scale})`, opacity,
            ...gradientStyle,
          }}>
            {word.text}
          </span>
        );
      })}
    </div>
  );
};
