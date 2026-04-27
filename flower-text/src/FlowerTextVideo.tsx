import {
  AbsoluteFill,
  OffthreadVideo,
  Sequence,
  useCurrentFrame,
  staticFile,
} from "remotion";
import type { FlowerTextProps, Segment, AnimationStyle } from "./types";
import { getPalette } from "./palettes";
import { GradientOverlay } from "./components/GradientOverlay";
import { LiveBadge } from "./components/LiveBadge";
import { SpringPop } from "./components/SpringPop";
import { SlideReveal } from "./components/SlideReveal";
import { DropSlam } from "./components/DropSlam";
import { CaptionBar } from "./components/CaptionBar";
import { StickerTag } from "./components/StickerTag";

// Splits a title string into animation tokens.
// - Whitespace delimits phrases (generate_props.py emits space-joined CJK phrases).
// - Within a phrase, a standalone CJK run is further chunked into 2-char groups
//   so per-word animations don't overflow horizontally.
const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
function tokenize(title: string): { text: string; isPop: boolean }[] {
  const pieces = title.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const piece of pieces) {
    if (CJK_RE.test(piece) && piece.length > 3) {
      for (let i = 0; i < piece.length; i += 2) out.push(piece.slice(i, i + 2));
    } else {
      out.push(piece);
    }
  }
  return out.map((text, i, arr) => ({
    text,
    isPop: i === arr.length - 1 || text.includes("!") || text.includes("！"),
  }));
}

const TitleAnimation: React.FC<{
  segment: Segment;
}> = ({ segment }) => {
  const palette = getPalette(segment.type);
  const words = tokenize(segment.title.text);

  // Title in top safe zone — not blocking the center of the video
  const containerStyle: React.CSSProperties = {
    position: "absolute",
    top: 110,
    left: 24,
    right: 24,
  };

  const dur = segment.durationFrames;

  switch (segment.title.animation) {
    case "spring":
      return <SpringPop words={words} palette={palette} durationFrames={dur} style={containerStyle} />;
    case "slide":
      return <SlideReveal words={words} palette={palette} durationFrames={dur} style={containerStyle} />;
    case "slam":
      return <DropSlam words={words} palette={palette} durationFrames={dur} style={containerStyle} />;
    case "karaoke":
      return <SpringPop words={words} palette={palette} durationFrames={dur} style={containerStyle} />;
    default:
      return <SpringPop words={words} palette={palette} durationFrames={dur} style={containerStyle} />;
  }
};

export const FlowerTextVideo: React.FC<FlowerTextProps> = ({
  videoSrc,
  segments,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {videoSrc && (
        <OffthreadVideo
          src={videoSrc.startsWith("http") ? videoSrc : staticFile(videoSrc.replace(/^\//, ""))}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      )}
      <GradientOverlay />
      <LiveBadge />
      {segments.map((seg, idx) => {
        const palette = getPalette(seg.type);
        return (
          <Sequence key={idx} from={seg.startFrame} durationInFrames={seg.durationFrames}>
            <TitleAnimation segment={seg} />
            {seg.stickers.map((label, si) => (
              <StickerTag
                key={si}
                label={label}
                palette={palette}
                delay={18 + si * 6}
                position={si === 0 ? { top: 110, right: 24 } : { top: 150, right: 24 }}
                rotation={si % 2 === 0 ? 2 : -2}
              />
            ))}
            {seg.captions.map((cap, ci) => (
              <CaptionBar key={ci} caption={cap} palette={palette} />
            ))}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
