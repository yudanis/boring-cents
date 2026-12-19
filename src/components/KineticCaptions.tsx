import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CLAMP, clamp, springIn} from '../lib/anim';
import {activeCaption, type TimedCaption} from '../lib/captions';
import {CAPTION_FONT} from '../lib/theme';

type Props = {
  captions: TimedCaption[];
  mode: 'word' | 'phrase';
  /** local frame of the scene */
  frame: number;
  /** hide captions from this local frame onward (used for the end splash) */
  hideFrom?: number;
};

/**
 * Word-by-word kinetic captions (reference style) or karaoke-style phrase
 * captions when `mode === 'phrase'`.
 */
export const KineticCaptions: React.FC<Props> = ({captions, mode, frame, hideFrom}) => {
  const {fps} = useVideoConfig();
  if (hideFrom !== undefined && frame >= hideFrom) {
    return null;
  }
  const active = activeCaption(captions, frame);
  if (!active) {
    return null;
  }

  if (mode === 'word') {
    const pop = springIn(frame, fps, active.from, {damping: 15, stiffness: 230, mass: 0.55});
    const outOpacity = interpolate(frame, [active.to - 3, active.to], [1, 0.55], CLAMP);
    return (
      <div
        style={{
          position: 'absolute',
          left: 44,
          right: 44,
          top: 1544,
          height: 128,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div
          key={active.from}
          style={{
            fontFamily: CAPTION_FONT,
            fontSize: 52,
            fontWeight: 800,
            letterSpacing: '-0.015em',
            color: '#ffffff',
            textAlign: 'center',
            lineHeight: 1.12,
            opacity: Math.min(1, pop * 1.8) * outOpacity,
            transform: `translateY(${(1 - pop) * 16}px) scale(${0.9 + 0.1 * pop})`,
            textShadow: '0 3px 22px rgba(0,0,0,0.95), 0 0 50px rgba(0,0,0,0.7)',
          }}
        >
          {active.text}
        </div>
      </div>
    );
  }

  // Phrase mode: full phrase stays on screen while words light up in sync.
  const local = frame - active.from;
  const total = Math.max(1, active.to - active.from);
  const progress = clamp(local / total, 0, 0.999);
  const words = active.text.split(/\s+/).filter(Boolean);
  const activeIdx = Math.floor(progress * words.length);
  return (
    <div
      style={{
        position: 'absolute',
        left: 64,
        right: 64,
        top: 1480,
        height: 190,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '4px 13px',
          fontFamily: CAPTION_FONT,
          fontSize: 46,
          fontWeight: 750,
          lineHeight: 1.28,
          letterSpacing: '-0.01em',
          textAlign: 'center',
          maxWidth: 910,
          textShadow: '0 3px 20px rgba(0,0,0,0.95)',
        }}
      >
        {words.map((word, i) => (
          <span
            key={i}
            style={{
              opacity: i <= activeIdx ? 1 : 0.32,
              color: i === activeIdx ? '#ffffff' : '#f3f4f2',
            }}
          >
            {word}
          </span>
        ))}
      </div>
    </div>
  );
};
