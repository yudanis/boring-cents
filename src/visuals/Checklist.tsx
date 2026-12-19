import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, springIn} from '../lib/anim';
import {toneColor, toneRgb} from '../lib/theme';
import type {ChecklistVisual} from '../schema';

/** Stacked checklist cards with animated check marks. */
export const Checklist: React.FC<{visual: ChecklistVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const headerIn = springIn(frame, fps, 0, {damping: 16, stiffness: 160});

  return (
    <div style={{width: 840, display: 'flex', flexDirection: 'column', gap: 20}}>
      {visual.header ? (
        <div
          style={{
            fontSize: 27,
            fontWeight: 800,
            letterSpacing: '0.24em',
            color: 'rgba(255,255,255,0.55)',
            marginBottom: 6,
            paddingLeft: 8,
            textTransform: 'uppercase',
            opacity: headerIn,
            transform: `translateY(${(1 - headerIn) * 12}px)`,
          }}
        >
          {visual.header}
        </div>
      ) : null}
      {visual.items.map((item, i) => {
        const delay = 4 + i * 7;
        const p = springIn(frame, fps, delay, {damping: 14, stiffness: 140});
        const check = easeOut(frame, delay + 6, 14);
        const col = toneColor(item.tone);
        const rgb = toneRgb(item.tone);
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 26,
              height: 106,
              padding: '0 32px',
              borderRadius: 26,
              border: `2px solid rgba(${rgb}, ${0.32 + 0.24 * check})`,
              background: `linear-gradient(180deg, rgba(${rgb}, ${0.08 + 0.05 * check}), rgba(255,255,255,0.03))`,
              boxShadow: '0 12px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06)',
              opacity: Math.min(1, p * 1.7),
              transform: `translateX(${(1 - p) * -30}px)`,
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                border: `3px solid ${col}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                background: 'rgba(0,0,0,0.22)',
              }}
            >
              <svg width="30" height="30" viewBox="0 0 24 24">
                <path
                  d="M5 12.5l4.2 4.2L19 7"
                  fill="none"
                  stroke={col}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="24"
                  strokeDashoffset={24 - 24 * check}
                />
              </svg>
            </div>
            <span style={{fontSize: 39, fontWeight: 700, color: '#f5f6f4', letterSpacing: '-0.015em'}}>
              {item.text}
            </span>
          </div>
        );
      })}
    </div>
  );
};
