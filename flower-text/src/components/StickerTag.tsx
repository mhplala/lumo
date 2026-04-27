import { spring, useCurrentFrame, useVideoConfig } from "remotion";

// Note: Palette interface is { name, primary, accent, stroke, captionBg, textBase }
// It's exported from ../palettes.ts
import type { Palette } from "../palettes";

interface StickerTagProps {
  label: string;
  palette: Palette;
  delay: number;
  position: { top?: number; bottom?: number; left?: number; right?: number };
  rotation?: number;
}

export const StickerTag: React.FC<StickerTagProps> = ({
  label, palette, delay, position, rotation = 3,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: frame - delay,
    fps,
    config: { damping: 12, stiffness: 200 },
  });

  return (
    <div
      style={{
        position: "absolute",
        ...position,
        transform: `scale(${progress}) rotate(${rotation}deg)`,
        background: palette.accent,
        color: "#000",
        fontWeight: 800,
        fontSize: 14,
        padding: "5px 12px",
        borderRadius: 5,
        boxShadow: "2px 3px 0 rgba(0,0,0,0.2)",
        letterSpacing: 1,
        fontFamily: "Inter, Helvetica, sans-serif",
        whiteSpace: "nowrap",
        zIndex: 8,
      }}
    >
      {label}
    </div>
  );
};
