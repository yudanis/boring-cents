import React from 'react';
import {Composition} from 'remotion';
import {Episode} from './Episode';
import rawEpisode from './data/episode.json';
import {getTotalFrames} from './lib/timing';
import {parseScript, type ScriptInput} from './schema';

const defaultProps: {script: ScriptInput} = {
  script: rawEpisode as unknown as ScriptInput,
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Episode"
      component={Episode}
      defaultProps={defaultProps}
      calculateMetadata={({props}) => {
        const script = parseScript(props.script);
        return {
          durationInFrames: getTotalFrames(script),
          fps: script.settings.fps,
          width: script.settings.width,
          height: script.settings.height,
        };
      }}
    />
  );
};
