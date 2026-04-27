import { interpolate, useCurrentFrame } from "remotion";

export const LiveBadge: React.FC = () => {
  const frame = useCurrentFrame();

  const opacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: 60, left: 36, right: 36,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        opacity,
        zIndex: 10,
      }}
    >
      <div
        style={{
          background: "#FF0050",
          color: "#fff",
          padding: "6px 16px",
          borderRadius: 6,
          fontSize: 22,
          fontWeight: 900,
          letterSpacing: 2,
          fontFamily: "Inter, Helvetica, sans-serif",
        }}
      >
        LIVE
      </div>
      <div
        style={{
          color: "rgba(255,255,255,0.7)",
          fontSize: 20,
          fontWeight: 600,
          fontFamily: "Inter, Helvetica, sans-serif",
        }}
      >
        2.4K watching
      </div>
    </div>
  );
};
