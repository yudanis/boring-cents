import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import {CentMark} from './Watermark';

/** End-card splash that covers the whole frame at the end of an outro scene. */
export const Splash: React.FC<{brand: string}> = ({brand}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = springIn(frame, fps, 0, {damping: 13, stiffness: 130});
  const fadeIn = Math.min(1, frame / 4);
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0a101d',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: fadeIn,
      }}
    >
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 70% 40% at 50% 48%, rgba(255,200,87,0.12) 0%, rgba(114,230,164,0.07) 38%, rgba(0,0,0,0) 70%)',
        }}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 28,
          opacity: Math.min(1, p * 2),
          transform: `scale(${0.86 + 0.14 * p})`,
        }}
      >
        <CentMark size={132} />
        <div style={{fontSize: 62, fontWeight: 800, letterSpacing: '-0.02em', color: '#fff'}}>
          {brand}
        </div>
        <div
          style={{
            width: 76,
            height: 5,
            borderRadius: 999,
            background: '#ffc857',
            opacity: 0.85,
            marginTop: 4,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
