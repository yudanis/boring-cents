import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import {rgba, toneColor} from '../lib/theme';
import type {BalanceVisual, Tone} from '../schema';

const W = 920;
const H = 620;
const CX = W / 2;
const CY = 238;
const ARM = 298;

/** Balance scale that tips toward the heavier side. */
export const Balance: React.FC<{visual: BalanceVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const settle = springIn(frame, fps, 14, {damping: 9, stiffness: 75, mass: 1.15});
  const enter = springIn(frame, fps, 0, {damping: 14, stiffness: 130});
  const angle = visual.tilt * 10.5 * settle + Math.sin(frame / 13) * 0.5 * settle;
  const rad = (angle * Math.PI) / 180;

  const lx = CX - ARM * Math.cos(rad);
  const ly = CY - ARM * Math.sin(rad);
  const rx = CX + ARM * Math.cos(rad);
  const ry = CY + ARM * Math.sin(rad);

  const rightHeavy = visual.tilt > 0.05;
  const leftHeavy = visual.tilt < -0.05;
  const equal = !rightHeavy && !leftHeavy;

  const pan = (
    side: 'left' | 'right',
    x: number,
    y: number,
    data: {value: string; label: string; tone: Tone},
  ) => {
    const heavy = side === 'right' ? rightHeavy : leftHeavy;
    const light = side === 'right' ? leftHeavy : rightHeavy;
    const tc = toneColor(data.tone);
    const blockW = equal ? 132 : heavy ? 166 : 104;
    const blockH = equal ? 84 : heavy ? 106 : 66;
    return (
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: 300,
          marginLeft: -150,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: Math.min(1, enter * 2),
          transform: `translateY(${(1 - enter) * -18}px)`,
        }}
      >
        <div
          style={{
            fontSize: 43,
            fontWeight: 800,
            color: tc,
            lineHeight: 1.05,
            whiteSpace: 'nowrap',
            letterSpacing: '-0.02em',
            textShadow: '0 2px 16px rgba(0,0,0,0.75)',
          }}
        >
          {data.value}
        </div>
        <div
          style={{
            fontSize: 26,
            fontWeight: 600,
            color: 'rgba(255,255,255,0.58)',
            marginTop: 4,
            whiteSpace: 'nowrap',
          }}
        >
          {data.label}
        </div>
        <div
          style={{
            width: 2,
            height: 42,
            marginTop: 6,
            background: 'linear-gradient(180deg, rgba(255,255,255,0.4), rgba(255,255,255,0.08))',
          }}
        />
        <div
          style={{
            width: blockW,
            height: blockH,
            borderRadius: 20,
            position: 'relative',
            overflow: 'hidden',
            background: heavy
              ? `linear-gradient(180deg, ${tc} 0%, ${rgba(tc, 0.55)} 100%)`
              : 'linear-gradient(180deg, #f7f8fa 0%, #c1c8d0 38%, #7a828c 100%)',
            border: heavy ? `2px solid ${rgba(tc, 0.85)}` : '2px solid rgba(255,255,255,0.35)',
            boxShadow: heavy
              ? `0 0 54px ${rgba(tc, 0.45)}, 0 18px 36px rgba(0,0,0,0.5)`
              : '0 16px 32px rgba(0,0,0,0.5), inset 0 2px 0 rgba(255,255,255,0.7)',
            opacity: heavy ? 1 : light ? 0.92 : 1,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 12,
              top: 12,
              width: '28%',
              height: '84%',
              borderRadius: 12,
              background: 'linear-gradient(180deg, rgba(255,255,255,0.32), rgba(255,255,255,0))',
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div style={{position: 'relative', width: W, height: H}}>
      {/* pivot base */}
      <div
        style={{
          position: 'absolute',
          left: CX - 290,
          top: CY + 196,
          width: 580,
          height: 6,
          borderRadius: 3,
          background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.28), rgba(255,255,255,0))',
          opacity: enter,
        }}
      />
      {/* pivot cone */}
      <div
        style={{
          position: 'absolute',
          left: CX - 98,
          top: CY + 4,
          width: 196,
          height: 200,
          clipPath: 'polygon(50% 0%, 100% 100%, 0% 100%)',
          background: 'linear-gradient(90deg, #4b525b 0%, #eef1f4 42%, #aab1ba 62%, #4b525b 100%)',
          filter: 'drop-shadow(0 14px 22px rgba(0,0,0,0.5))',
          opacity: enter,
        }}
      />
      {/* beam */}
      <div
        style={{
          position: 'absolute',
          left: CX - ARM,
          top: CY - 10,
          width: ARM * 2,
          height: 20,
          borderRadius: 10,
          background: 'linear-gradient(180deg, #ffffff 0%, #cdd3da 40%, #7e868f 100%)',
          boxShadow: '0 10px 24px rgba(0,0,0,0.5), inset 0 2px 0 rgba(255,255,255,0.7)',
          transformOrigin: 'center center',
          transform: `rotate(${angle}deg) scaleX(${0.6 + 0.4 * enter})`,
          opacity: Math.min(1, enter * 2),
        }}
      />
      {/* pivot cap */}
      <div
        style={{
          position: 'absolute',
          left: CX - 14,
          top: CY - 14,
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 35% 30%, #ffffff, #aeb5be 55%, #59616b)',
          boxShadow: '0 6px 14px rgba(0,0,0,0.5)',
          opacity: enter,
        }}
      />
      {pan('left', lx, ly, visual.left)}
      {pan('right', rx, ry, visual.right)}
    </div>
  );
};
