import type {Script} from '../schema';

export type SceneTiming = {
  /** first frame of the scene (inclusive) */
  start: number;
  /** number of frames in the scene */
  frames: number;
};

export type Timing = {
  scenes: SceneTiming[];
  total: number;
};

/** Shared between Root (calculateMetadata) and Episode so the lengths always agree. */
export const getTiming = (script: Script): Timing => {
  const fps = script.settings.fps;
  let cursor = 0;
  const scenes = script.scenes.map((scene) => {
    const frames = Math.max(1, Math.round(scene.duration * fps));
    const start = cursor;
    cursor += frames;
    return {start, frames};
  });
  return {scenes, total: cursor};
};

export const getTotalFrames = (script: Script): number => getTiming(script).total;
