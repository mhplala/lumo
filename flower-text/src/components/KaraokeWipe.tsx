import { interpolate, useCurrentFrame } from "remotion";
import type { WordToken } from "../types";
import type { Palette } from "../palettes";

interface KaraokeWipeProps {
  words: WordToken[];
  palette: Palette;
  fontSize?: number;
  startFrame?: number;
  framesPerWord?: number;
  style?: React.CSSProperties;
}

export const KaraokeWipe: React.FC<KaraokeWipeProps> = ({
  words, palette, fontSize = 36, startFrame = 0, framesPerWord = 10, style,
}) => {
  const frame = useCurrentFrame();

  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline", gap: 6, ...style }}>
      {words.map((word, i) => {
        const wordStart = startFrame + i * framesPerWord;
        const wipeProgress = interpolate(frame, [wordStart, wordStart + framesPerWord], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const baseColor = "rgba(255,255,255,0.25)";
        const fillColor = word.isPop ? palette.accent : palette.primary;
        const fillFontSize = word.isPop ? fontSize * 1.15 : fontSize;

        return (
          <span key={i} style={{ position: "relative", display: "inline-block", fontSize: fillFontSize, fontWeight: 800, fontFamily: "Inter, Helvetica, sans-serif", color: baseColor }}>
            {word.text}
            <span style={{
              position: "absolute", top: 0, left: 0, width: `${wipeProgress}%`,
              overflow: "hidden", whiteSpace: "nowrap",
              color: fillColor, fontWeight: 900, textShadow: `0 0 12px ${fillColor}50`,
            }}>
              {word.text}
            </span>
          </span>
        );
      })}
    </div>
  );
};
