import {Easing, interpolate, spring} from 'remotion';

export const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Eased 0→1 progress between `start` and `start + duration` frames. */
export const easeOut = (frame: number, start = 0, duration = 14): number =>
  interpolate(frame, [start, start + duration], [0, 1], {
    ...CLAMP,
    easing: Easing.out(Easing.cubic),
  });

/** Linear 0→1 fade. */
export const fade = (frame: number, start = 0, duration = 12): number =>
  interpolate(frame, [start, start + duration], [0, 1], CLAMP);

/** Spring that stays at 0 until `delay` frames have elapsed. */
export const springIn = (
  frame: number,
  fps: number,
  delay = 0,
  config: {damping?: number; stiffness?: number; mass?: number} = {},
): number => {
  if (frame <= delay) {
    return 0;
  }
  return spring({
    frame: frame - delay,
    fps,
    config: {damping: 14, stiffness: 150, mass: 0.8, ...config},
  });
};

/** Deterministic pseudo-random generator (0..1). */
export const seeded = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Map a number into [a, b]. */
export const clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value));
