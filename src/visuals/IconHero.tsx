import React from 'react';
import {springIn} from '../lib/anim';
import {toneColor, toneRgb} from '../lib/theme';
import type {IconVisual} from '../schema';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {Icon} from '../components/Icon';

/** Large glossy icon in a spotlight with optional tag pill, badge and label. */
export const IconHero: React.FC<{visual: IconVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const tone = visual.glow ?? 'green';
  const rgb = toneRgb(tone);
  const col = toneColor(tone);
  const size = visual.size;

  const pop = springIn(frame, fps, 2, {damping: 11, stiffness: 120, mass: 0.9});
  const float = Math.sin(frame / 22) * 7;
  const labelIn = springIn(frame, fps, 10, {damping: 14});
  const tagIn = springIn(frame, fps, 15, {damping: 10, stiffness: 170});
  const badgeIn = springIn(frame, fps, 12, {damping: 10, stiffness: 170});

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* spotlight orb */}
      <div
        style={{
          position: 'absolute',
          width: size * 1.75,
          height: size * 1.75,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(${rgb},0.27) 0%, rgba(${rgb},0.10) 38%, rgba(${rgb},0) 68%)`,
          left: '50%',
          top: '47%',
          transform: 'translate(-50%, -50%)',
          opacity: pop,
        }}
      />
      <div
        style={{
          position: 'relative',
          width: size,
          height: size,
          marginTop: -80,
          transform: `scale(${0.62 + 0.38 * pop}) translateY(${float}px) rotate(${visual.tilt}deg)`,
          opacity: Math.min(1, pop * 2),
          filter: `drop-shadow(0 0 46px rgba(${rgb}, 0.25))`,
        }}
      >
        <Icon name={visual.icon} size={size} />
        {visual.tag ? (
          <div
            style={{
              position: 'absolute',
              left: size * 0.66,
              top: size * 0.0,
              transform: `scale(${tagIn}) rotate(-2deg)`,
              transformOrigin: 'left bottom',
              whiteSpace: 'nowrap',
              background: visual.tag.tone === 'white' ? '#f3f5f2' : toneColor(visual.tag.tone),
              color: '#0c0f11',
              fontWeight: 800,
              fontSize: 32,
              padding: '12px 26px',
              borderRadius: 999,
              boxShadow: '0 14px 34px rgba(0,0,0,0.5)',
              letterSpacing: '-0.01em',
            }}
          >
            {visual.tag.text}
          </div>
        ) : null}
        {visual.badge ? (
          <div
            style={{
              position: 'absolute',
              left: size * 0.99,
              top: size * 0.4,
              width: 84,
              height: 84,
              borderRadius: '50%',
              background: '#0d1013',
              border: '2px solid rgba(255,255,255,0.24)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 29,
              color: '#f5f6f4',
              transform: `scale(${badgeIn})`,
              boxShadow: '0 10px 26px rgba(0,0,0,0.55)',
              textTransform: 'lowercase',
            }}
          >
            {visual.badge}
          </div>
        ) : null}
      </div>
      {visual.label ? (
        <div
          style={{
            marginTop: 48,
            transform: `translateY(${(1 - labelIn) * 18}px)`,
            opacity: labelIn,
            padding: '12px 32px',
            borderRadius: 999,
            border: '2px solid rgba(255,255,255,0.16)',
            background: 'rgba(255,255,255,0.045)',
            fontSize: 34,
            fontWeight: 700,
            color: '#f5f6f4',
            letterSpacing: '-0.01em',
            boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          }}
        >
          {visual.label}
        </div>
      ) : null}
      {/* unused variable guard for the accent colour */}
      <span style={{display: 'none', color: col}} />
    </div>
  );
};
