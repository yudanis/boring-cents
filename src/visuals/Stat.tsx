import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, springIn} from '../lib/anim';
import {toneColor, toneRgb} from '../lib/theme';
import type {StatVisual} from '../schema';

const formatNumber = (raw: string): string => {
  const [int, dec] = raw.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
};

/** Big count-up statistic – great for hooks and data-driven episodes. */
export const Stat: React.FC<{visual: StatVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const pop = springIn(frame, fps, 0, {damping: 11, stiffness: 120});
  const count = easeOut(frame, 8, 44);
  const labelIn = springIn(frame, fps, 34, {damping: 14, stiffness: 140});
  const subIn = springIn(frame, fps, 42, {damping: 15});

  const col = toneColor(visual.tone);
  const rgb = toneRgb(visual.tone);
  const raw = (visual.value * count).toFixed(visual.decimals);
  const shown = formatNumber(raw);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        width: 920,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'center',
          color: col,
          fontWeight: 800,
          lineHeight: 0.95,
          fontSize: 214,
          letterSpacing: '-0.05em',
          fontVariantNumeric: 'tabular-nums',
          textShadow: `0 0 80px rgba(${rgb}, 0.35)`,
          opacity: Math.min(1, pop * 2),
          transform: `scale(${0.82 + 0.18 * pop})`,
          whiteSpace: 'nowrap',
        }}
      >
        {visual.prefix ? <span style={{fontSize: 112, marginRight: 8}}>{visual.prefix}</span> : null}
        <span>{shown}</span>
        {visual.suffix ? <span style={{fontSize: 112, marginLeft: 8}}>{visual.suffix}</span> : null}
      </div>
      <div
        style={{
          fontSize: 46,
          fontWeight: 800,
          lineHeight: 1.2,
          letterSpacing: '-0.02em',
          color: '#f5f6f4',
          marginTop: 34,
          opacity: Math.min(1, labelIn * 2),
          transform: `translateY(${(1 - labelIn) * 16}px)`,
          textWrap: 'balance',
        }}
      >
        {visual.label}
      </div>
      {visual.sub ? (
        <div
          style={{
            fontSize: 30,
            fontWeight: 600,
            lineHeight: 1.35,
            color: 'rgba(255,255,255,0.5)',
            marginTop: 16,
            maxWidth: 800,
            opacity: Math.min(1, subIn * 2),
            transform: `translateY(${(1 - subIn) * 12}px)`,
            textWrap: 'balance',
          }}
        >
          {visual.sub}
        </div>
      ) : null}
    </div>
  );
};
