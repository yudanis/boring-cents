import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import {toneColor, toneRgb} from '../lib/theme';
import type {Tone} from '../schema';

type Props = {
  kicker?: string;
  text: string;
  tone: Tone;
};

/** Top-of-frame headline with an optional kicker above it. */
export const Headline: React.FC<Props> = ({kicker, text, tone}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  if (!text && !kicker) {
    return null;
  }
  const col = toneColor(tone);
  const rgb = toneRgb(tone);
  const p = springIn(frame, fps, 0, {damping: 13, stiffness: 150, mass: 0.7});
  const kp = springIn(frame, fps, 0, {damping: 16, stiffness: 180});
  const len = text.length;
  const fontSize = len > 44 ? 52 : len > 30 ? 60 : len > 18 ? 68 : 80;

  return (
    <div
      style={{
        position: 'absolute',
        top: 100,
        left: 56,
        right: 56,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      {kicker ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            marginBottom: 18,
            opacity: kp,
            transform: `translateY(${(1 - kp) * 12}px)`,
          }}
        >
          <span style={{width: 30, height: 3, borderRadius: 2, background: col, opacity: 0.8}} />
          <span
            style={{
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: '0.22em',
              color: col,
              textTransform: 'uppercase',
              lineHeight: 1.2,
            }}
          >
            {kicker}
          </span>
          <span style={{width: 30, height: 3, borderRadius: 2, background: col, opacity: 0.8}} />
        </div>
      ) : null}
      {text ? (
        <div
          style={{
            fontSize,
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: '-0.025em',
            color: col,
            opacity: Math.min(1, p * 2),
            transform: `translateY(${(1 - p) * 26}px) scale(${0.96 + 0.04 * p})`,
            textShadow:
              tone === 'white'
                ? '0 4px 30px rgba(0,0,0,0.55)'
                : `0 0 44px rgba(${rgb}, 0.28), 0 4px 30px rgba(0,0,0,0.55)`,
            textWrap: 'balance',
            maxWidth: 950,
          }}
        >
          {text}
        </div>
      ) : null}
    </div>
  );
};
