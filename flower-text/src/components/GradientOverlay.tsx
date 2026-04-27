import { AbsoluteFill } from "remotion";

export const GradientOverlay: React.FC = () => {
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: 0, left: 0, right: 0,
          height: 160,
          background: "linear-gradient(180deg, rgba(0,0,0,0.4) 0%, transparent 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0, left: 0, right: 0,
          height: 200,
          background: "linear-gradient(0deg, rgba(0,0,0,0.5) 0%, transparent 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
