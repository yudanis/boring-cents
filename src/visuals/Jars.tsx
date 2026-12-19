import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, springIn} from '../lib/anim';
import {COIN_STRIPES, fillGradient, rgba, toneColor, toneRgb} from '../lib/theme';
import type {JarsVisual} from '../schema';

/** Row of transparent jars that fill up with "coins". */
export const Jars: React.FC<{visual: JarsVisual}> = ({visual}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const headerIn = springIn(frame, fps, 0, {damping: 16, stiffness: 160});
  const count = visual.jars.length;

  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      {visual.header ? (
        <div
          style={{
            fontSize: 27,
            fontWeight: 800,
            letterSpacing: '0.24em',
            color: 'rgba(255,255,255,0.55)',
            marginBottom: 44,
            textTransform: 'uppercase',
            opacity: headerIn,
            transform: `translateY(${(1 - headerIn) * 12}px)`,
          }}
        >
          {visual.header}
        </div>
      ) : null}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: count >= 3 ? 44 : 64,
        }}
      >
        {visual.jars.map((jar, i) => {
          const delay = 3 + i * 5;
          const enter = springIn(frame, fps, delay, {damping: 12, stiffness: 140});
          const fill = jar.fill * easeOut(frame, delay + 8, 30);
          const rgb = toneRgb(jar.tone);
          const col = toneColor(jar.tone);
          const labelIn = springIn(frame, fps, delay + 12, {damping: 12, stiffness: 170});
          const fillPct = Math.max(0.001, fill) * 100;
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                opacity: Math.min(1, enter * 2),
                transform: `translateY(${(1 - enter) * 22}px)`,
              }}
            >
              <div style={{position: 'relative', width: 200, height: 400}}>
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '56%',
                    width: 360,
                    height: 440,
                    transform: 'translate(-50%, -50%)',
                    background: `radial-gradient(ellipse, rgba(${rgb}, 0.22) 0%, rgba(${rgb}, 0) 68%)`,
                    opacity: 0.45 + fill * 0.55,
                  }}
                />
                {/* lid */}
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 0,
                    width: 178,
                    height: 18,
                    borderRadius: 7,
                    transform: 'translateX(-50%)',
                    background: 'linear-gradient(180deg, #f7f8fa, #c3c9d1 45%, #6f7782)',
                    boxShadow: '0 6px 14px rgba(0,0,0,0.4)',
                  }}
                />
                {/* glass body */}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 24,
                    bottom: 0,
                    borderRadius: '28px 28px 38px 38px',
                    border: '2.5px solid rgba(255,255,255,0.22)',
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.09), rgba(255,255,255,0.03) 45%, rgba(255,255,255,0.05))',
                    overflow: 'hidden',
                    boxShadow: 'inset 0 0 26px rgba(255,255,255,0.05), 0 24px 54px rgba(0,0,0,0.5)',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: `${fillPct}%`,
                      backgroundImage: `${COIN_STRIPES}, ${fillGradient(jar.tone)}`,
                      boxShadow: `0 -8px 26px rgba(${rgb}, 0.35)`,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: `${fillPct}%`,
                      height: 4,
                      background: 'rgba(255,255,255,0.5)',
                      opacity: fill > 0.01 ? 0.7 : 0,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: 16,
                      top: 18,
                      width: 16,
                      height: '58%',
                      borderRadius: 10,
                      background: 'linear-gradient(180deg, rgba(255,255,255,0.34), rgba(255,255,255,0))',
                    }}
                  />
                </div>
                {/* rim */}
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 18,
                    width: 206,
                    height: 10,
                    borderRadius: 6,
                    transform: 'translateX(-50%)',
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.32), rgba(255,255,255,0.06))',
                    border: '1px solid rgba(255,255,255,0.18)',
                  }}
                />
              </div>
              <div
                style={{
                  marginTop: 28,
                  padding: '9px 26px',
                  borderRadius: 999,
                  background: jar.tone === 'white' ? '#f3f5f2' : col,
                  color: '#0a0d0f',
                  fontSize: 30,
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                  letterSpacing: '-0.01em',
                  transform: `scale(${labelIn})`,
                  boxShadow: `0 10px 26px ${rgba(col, 0.28)}`,
                }}
              >
                {jar.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
