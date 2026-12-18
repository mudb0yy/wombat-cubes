import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { WombatShort } from './Root';
import { DURATION_SECONDS } from './sprites';

const FPS = 60;

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="WombatShort"
      component={WombatShort}
      durationInFrames={Math.round(DURATION_SECONDS * FPS)}
      fps={FPS}
      width={1080}
      height={1920}
    />
  );
};

registerRoot(RemotionRoot);
