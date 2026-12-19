import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import {rgba, toneColor, toneRgb} from '../lib/theme';
import type {CompareVisual} from '../schema';
import {Icon} from '../components/Icon';

type CardData = CompareVisual['left'];

const CompareCard: React.FC<{
  data: CardData;
  side: -1 | 1;
  delay: number;
  frame: number;
  fps: number;
}> = ({data, side, delay, frame, fps}) => {
  const p = springIn(frame, fps, delay, {damping: 13, stiffness: 130});
  const col = toneColor(data.tone);
  const rgb = toneRgb(data.tone);
  const longest = Math.max(...data.text.map((line) => line.length));
  const fontSize = longest > 18 ? 30 : longest > 17 ? 32 : longest > 14 ? 35 : 40;
  return (
    <div
      style={{
        width: 392,
        minHeight: 430,
        borderRadius: 34,
        padding: '38px 22px 36px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        background: `linear-gradient(180deg, rgba(${rgb}, 0.17) 0%, rgba(${rgb}, 0.05) 55%, rgba(255,255,255,0.025) 100%)`,
        border: `2px solid rgba(${rgb}, 0.42)`,
        boxShadow: '0 26px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)',
        opacity: Math.min(1, p * 1.6),
        transform: `translateX(${(1 - p) * side * 42}px) translateY(${(1 - p) * 16}px) scale(${
          0.92 + 0.08 * p
        })`,
      }}
    >
      <div
        style={{
          fontSize: 30,
          fontWeight: 800,
          letterSpacing: '0.22em',
          color: col,
          textTransform: 'uppercase',
        }}
      >
        {data.title}
      </div>
      <div
        style={{
          marginTop: 28,
          width: 140,
          height: 140,
          borderRadius: '50%',
          background: `rgba(${rgb}, 0.14)`,
          border: `2px solid rgba(${rgb}, 0.35)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={data.icon} size={94} />
      </div>
      <div style={{marginTop: 28, display: 'flex', flexDirection: 'column', gap: 2}}>
        {data.text.map((line, i) => (
          <div
            key={i}
            style={{
              fontSize,
              fontWeight: 800,
              lineHeight: 1.18,
              color: '#f5f6f4',
              letterSpacing: '-0.02em',
              whiteSpace: longest > 21 ? 'normal' : 'nowrap',
            }}
          >
            {line}
          </div>
        ))}
      </div>
    </div>
  );
};

/** Two comparison cards (e.g. "gives money" vs "teaches how to earn"). */
export const Compare: React.FC<{visual: CompareVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const bottomIn = springIn(frame, fps, 24, {damping: 10, stiffness: 170});
  const bob = Math.sin(frame / 22) * 5;

  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'flex', gap: 30, alignItems: 'stretch'}}>
        <CompareCard data={visual.left} side={-1} delay={4} frame={frame} fps={fps} />
        <CompareCard data={visual.right} side={1} delay={9} frame={frame} fps={fps} />
      </div>
      {visual.bottomIcon ? (
        <div
          style={{
            marginTop: 36,
            position: 'relative',
            width: 190,
            height: 190,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: Math.min(1, bottomIn * 2),
            transform: `translateY(${(1 - bottomIn) * 26 + bob}px) scale(${0.6 + 0.4 * bottomIn})`,
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: -10,
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(114,230,164,0.30) 0%, rgba(114,230,164,0.08) 45%, rgba(114,230,164,0) 70%)',
            }}
          />
          <Icon name={visual.bottomIcon} size={160} />
        </div>
      ) : null}
    </div>
  );
};
