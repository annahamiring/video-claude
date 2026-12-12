import React from "react";
import { Composition } from "remotion";
import { LogoBug } from "./LogoBug";
import { DURATION, FPS, SIZE } from "./timing";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="LogoBug"
    component={LogoBug}
    durationInFrames={DURATION}
    fps={FPS}
    width={SIZE}
    height={SIZE}
  />
);
