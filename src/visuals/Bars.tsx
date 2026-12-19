import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, springIn} from '../lib/anim';
import {toneColor, toneRgb} from '../lib/theme';
import type {BarsVisual} from '../schema';

/** Animated metallic bar chart, with one bar highlighted in an accent colour. */
export const Bars: React.FC<{visual: BarsVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const count = visual.bars.length;
  const max = Math.max(...visual.bars.map((b) => b.value), 1);
  const highlightIdx =
    visual.highlight === 'last'
      ? count - 1
      : visual.highlight === 'none'
        ? -1
        : Math.min(count - 1, Math.max(0, visual.highlight));

  const labelIn = springIn(frame, fps, 0, {damping: 14, stiffness: 140});
  const prefixIn = easeOut(frame, 12, 14);

  return (
    <div style={{width: 820, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      {visual.label ? (
        <div
          style={{
            fontSize: 40,
            fontWeight: 800,
            color: '#f5f6f4',
            marginBottom: 42,
            textAlign: 'center',
            letterSpacing: '-0.015em',
            opacity: Math.min(1, labelIn * 2),
            transform: `translateY(${(1 - labelIn) * 16}px)`,
            maxWidth: 820,
          }}
        >
          {visual.label}
        </div>
      ) : null}
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'flex-end',
          gap: 8,
          borderBottom: '2px solid rgba(255,255,255,0.16)',
          paddingBottom: 0,
        }}
      >
        {visual.bars.map((bar, i) => {
          const grow = easeOut(frame, 5 + i * 4, 24);
          const height = 18 + (bar.value / max) * 400 * grow;
          const isHi = i === highlightIdx;
          const tone = isHi ? (bar.tone ?? visual.accent) : undefined;
          return (
            <div
              key={i}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                height: 440,
              }}
            >
              <div
                style={{
                  width: '68%',
                  maxWidth: 70,
                  height,
                  borderRadius: '12px 12px 3px 3px',
                  background: isHi
                    ? `linear-gradient(180deg, ${toneColor(tone!)} 0%, ${toneColor(tone!)} 38%, rgba(${toneRgb(
                        tone!,
                      )}, 0.55) 100%)`
                    : 'linear-gradient(180deg, #fafbfc 0%, #c9ced5 35%, #868d96 70%, #4f555d 100%)',
                  boxShadow: isHi
                    ? `0 0 36px rgba(${toneRgb(tone!)}, 0.55), inset 0 2px 0 rgba(255,255,255,0.5)`
                    : 'inset 0 2px 0 rgba(255,255,255,0.65), 0 10px 24px rgba(0,0,0,0.45)',
                }}
              />
            </div>
          );
        })}
      </div>
      <div style={{display: 'flex', width: '100%', gap: 8, marginTop: 16}}>
        {visual.bars.map((bar, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              textAlign: 'center',
              fontSize: 29,
              fontWeight: 750,
              color: i === highlightIdx ? toneColor(bar.tone ?? visual.accent) : 'rgba(255,255,255,0.5)',
              opacity: easeOut(frame, 10 + i * 3, 12) > 0 ? 1 : 0,
            }}
          >
            {bar.label}
          </div>
        ))}
      </div>
      {visual.prefix ? (
        <div
          style={{
            width: '100%',
            marginTop: 26,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            opacity: prefixIn * 0.75,
          }}
        >
          <span
            style={{
              fontSize: 25,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#f5f6f4',
            }}
          >
            {visual.prefix}
          </span>
          <div style={{flex: 1, height: 1, background: 'rgba(255,255,255,0.14)'}} />
        </div>
      ) : null}
    </div>
  );
};
