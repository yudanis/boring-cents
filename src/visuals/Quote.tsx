import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import {toneColor} from '../lib/theme';
import type {QuoteVisual} from '../schema';

/** Large centred quote / statement lines revealed one after another. */
export const Quote: React.FC<{visual: QuoteVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const subIn = springIn(frame, fps, 6 + visual.lines.length * 8, {damping: 15});

  return (
    <div
      style={{
        width: 920,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 24,
      }}
    >
      {visual.lines.map((line, i) => {
        const p = springIn(frame, fps, 4 + i * 9, {damping: 13, stiffness: 130});
        const isMuted = line.tone === 'white';
        const col = toneColor(line.tone);
        const fontSize = line.size ?? (isMuted ? 50 : 62);
        return (
          <div
            key={i}
            style={{
              fontSize,
              fontWeight: isMuted ? 650 : 800,
              color: isMuted ? 'rgba(245,246,244,0.6)' : col,
              lineHeight: 1.22,
              letterSpacing: '-0.02em',
              opacity: Math.min(1, p * 1.6),
              transform: `translateY(${(1 - p) * 24}px) scale(${0.94 + 0.06 * p})`,
              textWrap: 'balance',
              textShadow: isMuted
                ? '0 3px 24px rgba(0,0,0,0.5)'
                : `0 0 44px ${col}44, 0 3px 24px rgba(0,0,0,0.5)`,
              maxWidth: 900,
            }}
          >
            {line.text}
          </div>
        );
      })}
      {visual.sub ? (
        <div
          style={{
            fontSize: 30,
            fontWeight: 600,
            color: 'rgba(255,255,255,0.45)',
            marginTop: 10,
            opacity: Math.min(1, subIn * 2),
            transform: `translateY(${(1 - subIn) * 12}px)`,
          }}
        >
          {visual.sub}
        </div>
      ) : null}
    </div>
  );
};
