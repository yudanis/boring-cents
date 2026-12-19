/** Caption normalisation and timing. Pure functions – safe to import anywhere. */

export type CaptionInput = string | {text: string; at: number};
export type TimedCaption = {text: string; from: number; to: number};

export const captionText = (caption: CaptionInput): string =>
  typeof caption === 'string' ? caption : caption.text;

/**
 * Turns caption inputs into frame ranges local to the scene.
 * - If every caption has an explicit `at` (seconds), those are used.
 * - Otherwise captions are distributed evenly across the scene duration.
 */
export const resolveCaptions = (
  captions: CaptionInput[],
  durationInFrames: number,
  fps: number,
): TimedCaption[] => {
  if (captions.length === 0) {
    return [];
  }

  const texts = captions.map(captionText);
  const explicit = captions.every(
    (c): c is {text: string; at: number} => typeof c !== 'string' && typeof c.at === 'number',
  );

  let starts: number[];
  if (explicit) {
    starts = (captions as {text: string; at: number}[]).map((c) =>
      Math.min(durationInFrames - 1, Math.max(0, Math.round(c.at * fps))),
    );
  } else {
    const lead = Math.min(Math.round(durationInFrames * 0.04), 8);
    const span = Math.max(1, durationInFrames - lead * 2);
    starts = captions.map((_, i) => lead + Math.round((span * i) / captions.length));
  }

  return texts.map((text, i) => ({
    text,
    from: starts[i],
    to: i + 1 < texts.length ? Math.max(starts[i + 1], starts[i] + 1) : durationInFrames,
  }));
};

/** Active caption at a given local frame (or null). */
export const activeCaption = (
  captions: TimedCaption[],
  frame: number,
): TimedCaption | null => {
  for (const caption of captions) {
    if (frame >= caption.from && frame < caption.to) {
      return caption;
    }
  }
  return null;
};
