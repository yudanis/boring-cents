import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, springIn} from '../lib/anim';
import {rgba, toneColor, toneRgb} from '../lib/theme';
import type {ChoiceVisual} from '../schema';

/** Quiz-style answer options; the correct answer glows after `revealDelay` seconds. */
export const Choice: React.FC<{visual: ChoiceVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const revealFrame = Math.round(visual.revealDelay * fps);

  return (
    <div style={{width: 850, display: 'flex', flexDirection: 'column', gap: 24}}>
      {visual.options.map((opt, i) => {
        const p = springIn(frame, fps, 4 + i * 5, {damping: 14, stiffness: 140});
        const isCorrect = opt.correct;
        const hasTone = Boolean(opt.tone) || isCorrect;
        const tone = opt.tone ?? (isCorrect ? 'green' : 'white');
        const col = toneColor(tone);
        const rgb = toneRgb(tone);
        const revealed = isCorrect ? easeOut(frame, revealFrame, 14) : frame >= revealFrame ? 1 : 0;
        const lit = hasTone && (isCorrect ? frame >= revealFrame : true);

        const borderAlpha = isCorrect
          ? 0.16 + 0.56 * revealed
          : hasTone
            ? 0.42
            : 0.16;
        const bg = lit ? rgba(col, 0.04 + 0.1 * revealed) : 'rgba(255,255,255,0.04)';
        const borderColor =
          isCorrect || hasTone
            ? `rgba(${rgb}, ${borderAlpha})`
            : 'rgba(255,255,255,0.16)';

        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 26,
              height: 114,
              padding: '0 30px',
              borderRadius: 28,
              border: `2px solid ${borderColor}`,
              background: bg,
              boxShadow:
                isCorrect && revealed > 0
                  ? `0 0 ${40 * revealed}px rgba(${rgb}, ${0.34 * revealed}), 0 16px 34px rgba(0,0,0,0.35)`
                  : '0 14px 30px rgba(0,0,0,0.32)',
              opacity: Math.min(1, p * 1.7),
              transform: `translateY(${(1 - p) * 24}px) scale(${
                isCorrect ? 1 + 0.018 * Math.sin(Math.min(1, revealed) * Math.PI) : 1
              })`,
            }}
          >
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: '50%',
                background: lit ? col : 'rgba(255,255,255,0.12)',
                color: lit ? '#0b0e10' : '#f5f6f4',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 32,
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              {opt.key}
            </div>
            <span style={{fontSize: 41, fontWeight: 700, color: '#f5f6f4', letterSpacing: '-0.015em'}}>
              {opt.text}
            </span>
            {isCorrect ? (
              <div
                style={{
                  marginLeft: 'auto',
                  opacity: revealed,
                  transform: `scale(${0.6 + 0.4 * revealed})`,
                  flexShrink: 0,
                }}
              >
                <svg width="46" height="46" viewBox="0 0 46 46">
                  <circle cx="23" cy="23" r="21" fill={rgba(col, 0.16)} stroke={col} strokeWidth="3" />
                  <path
                    d="M13 23.5l6.5 6.5L33 16"
                    fill="none"
                    stroke={col}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
