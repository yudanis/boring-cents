import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import {rgba, toneColor, toneRgb} from '../lib/theme';
import type {ProgressVisual} from '../schema';

/** Progress bar (e.g. "First paycheck 100%") with an optional week strip of day tiles. */
export const Progress: React.FC<{visual: ProgressVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const col = toneColor(visual.tone);
  const rgb = toneRgb(visual.tone);
  const enter = springIn(frame, fps, 0, {damping: 15, stiffness: 130});
  const grow = springIn(frame, fps, 6, {damping: 14, stiffness: 85, mass: 1});
  const pct = Math.max(0, Math.min(1, visual.value * grow));
  const days = visual.days;

  return (
    <div style={{width: 850, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          opacity: Math.min(1, enter * 2),
          transform: `translateY(${(1 - enter) * 18}px)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 20,
          }}
        >
          <span style={{fontSize: 38, fontWeight: 650, color: 'rgba(255,255,255,0.82)'}}>
            {visual.label}
          </span>
          <span style={{fontSize: 42, fontWeight: 800, color: col, letterSpacing: '-0.01em'}}>
            {visual.valueLabel}
          </span>
        </div>
        <div
          style={{
            height: 48,
            borderRadius: 999,
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.08)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct * 100}%`,
              height: '100%',
              borderRadius: 999,
              background: `linear-gradient(90deg, rgba(${rgb}, 0.62) 0%, ${col} 60%, #e2ffee 100%)`,
              boxShadow: `0 0 32px rgba(${rgb}, 0.6)`,
            }}
          />
        </div>
      </div>

      {days.length > 0 ? (
        <div style={{display: 'flex', gap: 12, marginTop: 58, justifyContent: 'center'}}>
          {days.map((day, i) => {
            const dIn = springIn(frame, fps, 12 + i * 3, {damping: 13, stiffness: 160});
            return (
              <div
                key={i}
                style={{
                  width: 102,
                  height: 108,
                  borderRadius: 24,
                  border: `2px solid ${
                    day.active ? rgba(col, 0.65) : 'rgba(255,255,255,0.14)'
                  }`,
                  background: day.active ? rgba(col, 0.14) : 'rgba(255,255,255,0.035)',
                  boxShadow: day.active ? `0 0 28px ${rgba(col, 0.3)}` : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 12,
                  opacity: Math.min(1, dIn * 2),
                  transform: `translateY(${(1 - dIn) * 16}px)`,
                }}
              >
                <span
                  style={{
                    fontSize: 25,
                    fontWeight: 750,
                    color: day.active ? '#ffffff' : 'rgba(255,255,255,0.6)',
                  }}
                >
                  {day.label}
                </span>
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    border: `2.5px solid ${day.active ? col : 'rgba(255,255,255,0.3)'}`,
                    background: day.active ? col : 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {day.active ? (
                    <svg width="16" height="16" viewBox="0 0 24 24">
                      <path
                        d="M5 12.5l4.2 4.2L19 7"
                        fill="none"
                        stroke="#07130c"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
