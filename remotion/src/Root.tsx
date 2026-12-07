import React from "react";
import { Composition } from "remotion";
import { TasmanBridgeShort, TASMAN_BRIDGE_FRAMES } from "./videos/tasman-bridge/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="TasmanBridgeShort" component={TasmanBridgeShort} durationInFrames={TASMAN_BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
