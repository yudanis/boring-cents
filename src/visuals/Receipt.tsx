import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, springIn} from '../lib/anim';
import {toneColor} from '../lib/theme';
import type {ReceiptVisual} from '../schema';

/** Glassy "expenses" receipt with staggered rows and a bold total. */
export const Receipt: React.FC<{visual: ReceiptVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const panelIn = springIn(frame, fps, 0, {damping: 15, stiffness: 130});
  const totalDelay = 8 + visual.rows.length * 6;
  const totalIn = springIn(frame, fps, totalDelay, {damping: 12, stiffness: 160});

  return (
    <div style={{width: '100%', display: 'flex', justifyContent: 'center'}}>
      <div
        style={{
          width: 780,
          borderRadius: 38,
          padding: '44px 46px 42px',
          background: 'linear-gradient(180deg, rgba(255,255,255,0.075), rgba(255,255,255,0.032))',
          border: '2px solid rgba(255,255,255,0.15)',
          boxShadow: '0 34px 84px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)',
          transform: `scale(${0.9 + 0.1 * panelIn})`,
          opacity: Math.min(1, panelIn * 2.2),
        }}
      >
        <div
          style={{
            fontSize: 27,
            fontWeight: 800,
            letterSpacing: '0.28em',
            color: 'rgba(255,255,255,0.55)',
            textTransform: 'uppercase',
          }}
        >
          {visual.title}
        </div>
        <div style={{marginTop: 22}}>
          {visual.rows.map((row, i) => {
            const p = easeOut(frame, 5 + i * 6, 12);
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  padding: '22px 0',
                  borderBottom: '2px dashed rgba(255,255,255,0.09)',
                  opacity: p,
                  transform: `translateX(${(1 - p) * -22}px)`,
                }}
              >
                <span
                  style={{
                    fontSize: 40,
                    fontWeight: 650,
                    color: '#f5f6f4',
                    letterSpacing: '-0.01em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {row.label}
                </span>
                <span style={{fontSize: 40, fontWeight: 750, color: toneColor(row.tone), whiteSpace: 'nowrap'}}>
                  {row.value}
                </span>
              </div>
            );
          })}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginTop: 28,
            opacity: totalIn,
            transform: `translateY(${(1 - totalIn) * 16}px)`,
          }}
        >
          <span style={{fontSize: 44, fontWeight: 800, color: '#f5f6f4'}}>{visual.total.label}</span>
          <span
            style={{
              fontSize: 58,
              fontWeight: 800,
              color: toneColor(visual.total.tone),
              textShadow: `0 0 34px rgba(255,94,121,0.25)`,
              letterSpacing: '-0.02em',
            }}
          >
            {visual.total.value}
          </span>
        </div>
      </div>
    </div>
  );
};
