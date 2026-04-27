import { interpolate, useCurrentFrame } from "remotion";
import { KaraokeWipe } from "./KaraokeWipe";
import type { Caption } from "../types";
import type { Palette } from "../palettes";

interface CaptionBarProps {
  caption: Caption;
  palette: Palette;
}

export const CaptionBar: React.FC<CaptionBarProps> = ({ caption, palette }) => {
  const frame = useCurrentFrame();
  const relativeFrame = frame - caption.startFrame;
  const fadeIn = interpolate(relativeFrame, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(relativeFrame, [caption.durationFrames - 8, caption.durationFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const opacity = Math.min(fadeIn, fadeOut);

  if (relativeFrame < 0 || relativeFrame > caption.durationFrames) return null;

  return (
    <div style={{
      position: "absolute", bottom: 60, left: 24, right: 24,
      display: "flex", justifyContent: "center", opacity, zIndex: 6,
    }}>
      <div style={{
        padding: "10px 20px", background: "rgba(0,0,0,0.35)",
        backdropFilter: "blur(8px)", borderRadius: 10,
      }}>
        <KaraokeWipe words={caption.words} palette={palette} startFrame={caption.startFrame} framesPerWord={8} fontSize={28} />
      </div>
    </div>
  );
};
