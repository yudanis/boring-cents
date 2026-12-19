import React from 'react';
import {AbsoluteFill} from 'remotion';
import {seeded} from '../lib/anim';

const NOISE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='0.55'/></svg>`;
const NOISE_URL = `url("data:image/svg+xml,${encodeURIComponent(NOISE_SVG)}")`;

const PARTICLES = Array.from({length: 28}, (_, i) => ({
  x: seeded(i * 3.1 + 1) * 100,
  y: seeded(i * 5.7 + 2) * 100,
  size: 2 + seeded(i * 7.3 + 3) * 3.5,
  speed: 0.06 + seeded(i * 2.9 + 4) * 0.14,
  phase: seeded(i * 4.3 + 5) * Math.PI * 2,
  alpha: 0.08 + seeded(i * 6.1 + 6) * 0.22,
}));

/** Persistent backdrop: charcoal gradient, film grain, floating dust and vignette. */
export const Background: React.FC<{frame: number; toneRgb: string}> = ({frame, toneRgb}) => {
  const pulse = 0.5 + 0.5 * Math.sin(frame / 46);
  return (
    <AbsoluteFill style={{backgroundColor: '#07090b', overflow: 'hidden'}}>
      <AbsoluteFill
        style={{background: 'linear-gradient(180deg, #0b0e12 0%, #080a0d 38%, #060809 100%)'}}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 78% 36% at 50% 44%, rgba(${toneRgb}, ${
            0.1 + 0.025 * pulse
          }) 0%, rgba(${toneRgb}, 0.045) 40%, rgba(${toneRgb}, 0) 72%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 46% 24% at 50% 40%, rgba(160, 200, 185, 0.06) 0%, rgba(0,0,0,0) 70%)',
        }}
      />
      {PARTICLES.map((p, i) => {
        const y = (((p.y - frame * p.speed * 0.25) % 100) + 100) % 100;
        const twinkle = 0.55 + 0.45 * Math.sin(frame / 34 + p.phase);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              top: `${y}%`,
              width: p.size,
              height: p.size,
              borderRadius: '50%',
              background: '#d7efe3',
              opacity: p.alpha * twinkle,
              filter: 'blur(0.4px)',
            }}
          />
        );
      })}
      <AbsoluteFill
        style={{
          backgroundImage: NOISE_URL,
          backgroundSize: '220px 220px',
          opacity: 0.16,
          mixBlendMode: 'overlay',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 85% 70% at 50% 46%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.5) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 16%, rgba(0,0,0,0) 82%, rgba(0,0,0,0.5) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

/** Spotlights the stage behind the central infographic. Rendered per scene so it fades with it. */
export const SceneGlow: React.FC<{toneRgb: string; frame: number}> = ({toneRgb, frame}) => {
  const pulse = 0.5 + 0.5 * Math.sin(frame / 28);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 68% 31% at 50% 45%, rgba(${toneRgb}, ${
            0.17 + 0.03 * pulse
          }) 0%, rgba(${toneRgb}, 0.07) 36%, rgba(${toneRgb}, 0.02) 58%, rgba(${toneRgb}, 0) 74%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '14%',
          right: '14%',
          top: '57.5%',
          height: 2,
          background:
            'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.07), rgba(255,255,255,0))',
        }}
      />
    </AbsoluteFill>
  );
};
