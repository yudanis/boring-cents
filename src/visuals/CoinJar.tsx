import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, springIn} from '../lib/anim';
import {COIN_STRIPES, fillGradient, rgba, toneColor, toneRgb} from '../lib/theme';
import type {JarVisual} from '../schema';
import {Icon} from '../components/Icon';

/** Single savings jar with optional bonus tag and a goal item beside it. */
export const CoinJar: React.FC<{visual: JarVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const tone = visual.tone;
  const col = toneColor(tone);
  const rgb = toneRgb(tone);

  const enter = springIn(frame, fps, 0, {damping: 12, stiffness: 120});
  const fillP = visual.fill * easeOut(frame, 10, 36);
  const amountIn = easeOut(frame, 24, 14);
  const bonusIn = springIn(frame, fps, 38, {damping: 10, stiffness: 170});
  const goalIn = springIn(frame, fps, 30, {damping: 12, stiffness: 130});
  const float = Math.sin(frame / 26) * 4;
  const fillPct = Math.max(0.001, fillP) * 100;

  const jar = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: `translateY(${float}px)`,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 300,
          height: 500,
          opacity: Math.min(1, enter * 2),
          transform: `scale(${0.82 + 0.18 * enter})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '56%',
            width: 560,
            height: 600,
            transform: 'translate(-50%, -50%)',
            background: `radial-gradient(ellipse, rgba(${rgb}, 0.24) 0%, rgba(${rgb}, 0) 68%)`,
            opacity: 0.4 + fillP * 0.6,
          }}
        />
        {/* lid */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            width: 224,
            height: 24,
            borderRadius: 10,
            transform: 'translateX(-50%)',
            background: 'linear-gradient(180deg, #f7f8fa, #c3c9d1 45%, #6f7782)',
            boxShadow: '0 8px 18px rgba(0,0,0,0.45)',
            zIndex: 3,
          }}
        />
        {/* glass body */}
        <div
          style={{
            position: 'absolute',
            left: 14,
            right: 14,
            top: 30,
            bottom: 0,
            borderRadius: '24px 24px 48px 48px',
            border: '3px solid rgba(255,255,255,0.24)',
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.09), rgba(255,255,255,0.03) 45%, rgba(255,255,255,0.05))',
            overflow: 'hidden',
            boxShadow: 'inset 0 0 30px rgba(255,255,255,0.06), 0 28px 60px rgba(0,0,0,0.55)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: `${fillPct}%`,
              backgroundImage: `${COIN_STRIPES}, ${fillGradient(tone)}`,
              boxShadow: `0 -10px 34px rgba(${rgb}, 0.4)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: `${fillPct}%`,
              height: 5,
              background: 'rgba(255,255,255,0.55)',
              opacity: fillP > 0.01 ? 0.7 : 0,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 20,
              top: 22,
              width: 22,
              height: '56%',
              borderRadius: 12,
              background: 'linear-gradient(180deg, rgba(255,255,255,0.36), rgba(255,255,255,0))',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '55%',
              transform: 'translateY(-50%)',
              textAlign: 'center',
              fontSize: 50,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: '#ffffff',
              opacity: amountIn,
              textShadow: '0 3px 16px rgba(0,0,0,0.85), 0 0 30px rgba(0,0,0,0.5)',
              whiteSpace: 'nowrap',
            }}
          >
            {visual.amountText}
          </div>
        </div>
        {/* rim */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 22,
            width: 262,
            height: 12,
            borderRadius: 8,
            transform: 'translateX(-50%)',
            background: 'linear-gradient(180deg, rgba(255,255,255,0.34), rgba(255,255,255,0.07))',
            border: '1px solid rgba(255,255,255,0.2)',
            zIndex: 4,
          }}
        />
        {/* bonus tag */}
        {visual.bonus ? (
          <div
            style={{
              position: 'absolute',
              left: '52%',
              top: -16,
              zIndex: 5,
              transform: `scale(${bonusIn}) rotate(-2deg) translateY(${
                bonusIn > 0 ? Math.sin(frame / 20) * 3 : 0
              }px)`,
              transformOrigin: 'left bottom',
              whiteSpace: 'nowrap',
              background: toneColor(visual.bonus.tone),
              color: '#0b0e10',
              fontSize: 30,
              fontWeight: 800,
              padding: '10px 22px',
              borderRadius: 999,
              boxShadow: '0 14px 34px rgba(0,0,0,0.5)',
              letterSpacing: '-0.01em',
            }}
          >
            {visual.bonus.text}
          </div>
        ) : null}
      </div>
      {visual.label ? (
        <div
          style={{
            marginTop: 30,
            padding: '10px 32px',
            borderRadius: 999,
            background: col,
            color: '#08110c',
            fontSize: 32,
            fontWeight: 800,
            letterSpacing: '-0.01em',
            transform: `scale(${enter})`,
            boxShadow: `0 12px 30px ${rgba(col, 0.3)}`,
          }}
        >
          {visual.label}
        </div>
      ) : null}
    </div>
  );

  const goal = visual.goal ? (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 18,
        opacity: Math.min(1, goalIn * 2),
        transform: `translateY(${(1 - goalIn) * 20}px)`,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 250,
          height: 250,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(114,230,164,0.22), rgba(114,230,164,0) 68%)',
          }}
        />
        <Icon name={visual.goal.icon} size={230} />
      </div>
      <div
        style={{
          padding: '10px 26px',
          borderRadius: 999,
          border: '2px solid rgba(114,230,164,0.45)',
          background: 'rgba(114,230,164,0.13)',
          color: '#dbffe9',
          fontSize: 29,
          fontWeight: 700,
          whiteSpace: 'nowrap',
        }}
      >
        {visual.goal.label}
      </div>
      {visual.goal.note ? (
        <div
          style={{
            fontSize: 25,
            fontWeight: 600,
            color: 'rgba(255,255,255,0.5)',
            whiteSpace: 'nowrap',
          }}
        >
          {visual.goal.note}
        </div>
      ) : null}
    </div>
  ) : null;

  return (
    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 44}}>
      {jar}
      {goal}
    </div>
  );
};
