import { Composition } from "remotion";
import { FlowerTextVideo } from "./FlowerTextVideo";
import type { FlowerTextProps } from "./types";

const defaultProps: FlowerTextProps = {
  fps: 30,
  width: 1080,
  height: 1920,
  totalDurationFrames: 300,
  videoSrc: "",
  segments: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition<FlowerTextProps>
      id="FlowerTextVideo"
      component={FlowerTextVideo}
      fps={30}
      width={1080}
      height={1920}
      durationInFrames={300}
      defaultProps={defaultProps}
      calculateMetadata={async ({ props }) => {
        return {
          durationInFrames: props.totalDurationFrames || 300,
          fps: props.fps || 30,
          width: props.width || 1080,
          height: props.height || 1920,
        };
      }}
    />
  );
};
