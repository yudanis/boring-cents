import React from 'react';
import {AbsoluteFill} from 'remotion';

/** Gold "cent" coin mark used for the channel watermark and end splash. */
export const CentMark: React.FC<{size?: number}> = ({size = 34}) => (
  <div
    style={{
      width: size,
      height: size,
      flexShrink: 0,
      boxSizing: 'border-box',
      borderRadius: '50%',
      border: `${Math.max(1, size * 0.05)}px solid rgba(255, 255, 255, 0.38)`,
      background: 'linear-gradient(160deg, #ffe08a 0%, #ffc857 46%, #d99a2b 100%)',
      boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.5), 0 2px 8px rgba(0,0,0,0.45)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#2a1c00',
      fontFamily: "'Plus Jakarta Sans Variable', 'Inter Variable', system-ui, sans-serif",
      fontWeight: 800,
      fontSize: size * 0.6,
      lineHeight: 1,
    }}
  >
    <span style={{transform: 'translateY(-0.02em)'}}>¢</span>
  </div>
);

/** Bottom-centre channel watermark: brand mark, channel name and handle. */
export const Watermark: React.FC<{brand: string; handle: string}> = ({brand, handle}) => {
  const cleanHandle = handle.startsWith('@') ? handle : `@${handle}`;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', pointerEvents: 'none'}}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          marginBottom: 56,
          opacity: 0.95,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <CentMark size={30} />
          <span
            style={{
              fontSize: 33,
              fontWeight: 800,
              letterSpacing: '-0.01em',
              color: '#fff',
              lineHeight: 1,
            }}
          >
            {brand}
          </span>
        </div>
        <span
          style={{
            fontSize: 22,
            fontWeight: 650,
            color: 'rgba(255,255,255,0.82)',
            letterSpacing: '0.01em',
          }}
        >
          {cleanHandle}
        </span>
      </div>
    </AbsoluteFill>
  );
};

/** Thin progress bar along the very top of the frame. */
export const ProgressBar: React.FC<{progress: number; toneRgb: string}> = ({progress, toneRgb}) => {
  return (
    <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 6, zIndex: 20}}>
      <div
        style={{
          width: `${Math.min(100, Math.max(0, progress * 100))}%`,
          height: '100%',
          borderRadius: '0 4px 4px 0',
          background: `linear-gradient(90deg, rgba(${toneRgb}, 0.55), rgb(${toneRgb}))`,
          boxShadow: `0 0 18px rgba(${toneRgb}, 0.6)`,
          opacity: 0.9,
        }}
      />
    </div>
  );
};
