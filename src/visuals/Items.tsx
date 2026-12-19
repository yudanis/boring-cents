import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import {rgba, toneColor, toneRgb} from '../lib/theme';
import type {ItemsVisual} from '../schema';
import {Icon} from '../components/Icon';

/** Grid of small icon cards – useful for "stack" visuals (4 car washes, 3 jars …). */
export const Items: React.FC<{visual: ItemsVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cardW = visual.columns === 4 ? 196 : visual.columns === 3 ? 264 : 404;
  const iconSize = visual.columns === 4 ? 100 : 116;

  return (
    <div
      style={{
        width: 860,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 20,
        justifyContent: 'center',
      }}
    >
      {visual.items.map((item, i) => {
        const p = springIn(frame, fps, 4 + i * 5, {damping: 11, stiffness: 150});
        const col = toneColor(item.tone);
        const rgb = toneRgb(item.tone);
        return (
          <div
            key={i}
            style={{
              width: cardW,
              padding: '24px 12px 22px',
              borderRadius: 28,
              background: 'linear-gradient(180deg, rgba(255,255,255,0.075), rgba(255,255,255,0.03))',
              border: `2px solid ${rgba(col, 0.32)}`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              opacity: Math.min(1, p * 1.6),
              transform: `scale(${0.7 + 0.3 * p}) translateY(${(1 - p) * 16}px)`,
              boxShadow: '0 16px 36px rgba(0,0,0,0.35)',
            }}
          >
            <Icon name={item.icon} size={iconSize} />
            {item.label ? (
              <div
                style={{
                  fontSize: 25,
                  fontWeight: 700,
                  color: 'rgba(255,255,255,0.78)',
                  textAlign: 'center',
                  lineHeight: 1.15,
                }}
              >
                {item.label}
              </div>
            ) : null}
            {item.value ? (
              <div
                style={{
                  fontSize: 29,
                  fontWeight: 800,
                  color: col,
                  textAlign: 'center',
                  lineHeight: 1.1,
                  letterSpacing: '-0.01em',
                }}
              >
                {item.value}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
