import React from 'react';
import {Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {springIn} from '../lib/anim';
import type {Meta, OutroVisual} from '../schema';

const resolveSrc = (src: string): string =>
  /^https?:\/\//.test(src) ? src : staticFile(src.replace(/^\/+/, ''));

/** Host card outro: avatar, handle, animated waveform, topic pills and a Subscribe button. */
export const Outro: React.FC<{visual: OutroVisual; meta: Meta}> = ({visual, meta}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const handleRaw = visual.handle ?? meta.host.handle;
  const handle = handleRaw.startsWith('@') ? handleRaw : `@${handleRaw}`;
  const avatar = visual.avatar ?? meta.host.avatar;
  const topics = visual.topics.length > 0 ? visual.topics : meta.topics;
  const initial =
    (meta.host.displayName ?? handleRaw).replace('@', '').trim().charAt(0).toUpperCase() || 'D';

  const avatarIn = springIn(frame, fps, 2, {damping: 10, stiffness: 130});
  const handleIn = springIn(frame, fps, 10, {damping: 14, stiffness: 150});
  const waveIn = springIn(frame, fps, 14, {damping: 15, stiffness: 140});
  const btnIn = springIn(frame, fps, 30, {damping: 9, stiffness: 170});
  const pulse = 1 + 0.025 * Math.sin(frame / 6);

  const bars = 44;
  const wave = Array.from({length: bars}, (_, i) => {
    const env = Math.sin((Math.PI * i) / (bars - 1));
    const a = Math.abs(Math.sin(frame / 5.5 + i * 0.62));
    const b = 0.55 + 0.45 * Math.sin(frame / 11 + i * 0.31);
    return 8 + env * 54 * a * b;
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        marginTop: -40,
      }}
    >
      {/* avatar with gradient ring */}
      <div style={{position: 'relative', width: 300, height: 300}}>
        <div
          style={{
            position: 'absolute',
            inset: -34,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(114,230,164,0.26) 0%, rgba(105,183,255,0.10) 45%, rgba(0,0,0,0) 70%)',
            opacity: avatarIn,
          }}
        />
        <div
          style={{
            width: 300,
            height: 300,
            borderRadius: '50%',
            padding: 7,
            boxSizing: 'border-box',
            background:
              'conic-gradient(from 210deg, #25f4ee, #72e6a4, #ffc857, #ff5e79, #69b7ff, #25f4ee)',
            boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
            opacity: Math.min(1, avatarIn * 2),
            transform: `scale(${0.7 + 0.3 * avatarIn})`,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              border: '6px solid #0b0e11',
              boxSizing: 'border-box',
              overflow: 'hidden',
              background: 'radial-gradient(circle at 32% 24%, #3b4a44 0%, #17211d 55%, #0b0f0e 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {avatar ? (
              <Img
                src={resolveSrc(avatar)}
                style={{width: '100%', height: '100%', objectFit: 'cover'}}
              />
            ) : (
              <span
                style={{
                  fontSize: 132,
                  fontWeight: 800,
                  color: '#e9fff3',
                  letterSpacing: '-0.04em',
                  textShadow: '0 0 44px rgba(114,230,164,0.45)',
                }}
              >
                {initial}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* handle */}
      <div
        style={{
          marginTop: 36,
          fontSize: 46,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: '#f5f6f4',
          opacity: Math.min(1, handleIn * 2),
          transform: `translateY(${(1 - handleIn) * 16}px)`,
          textShadow: '0 3px 22px rgba(0,0,0,0.6)',
        }}
      >
        {handle}
      </div>

      {/* waveform */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          height: 68,
          marginTop: 18,
          opacity: Math.min(1, waveIn * 2) * 0.86,
        }}
      >
        {wave.map((h, i) => (
          <div
            key={i}
            style={{
              width: 5,
              height: h * waveIn,
              borderRadius: 3,
              background: 'linear-gradient(180deg, #ffffff, rgba(255,255,255,0.55))',
            }}
          />
        ))}
      </div>

      {/* topic pills */}
      {topics.length > 0 ? (
        <div style={{display: 'flex', gap: 14, marginTop: 28, justifyContent: 'center'}}>
          {topics.slice(0, 3).map((topic, i) => {
            const p = springIn(frame, fps, 18 + i * 4, {damping: 13, stiffness: 160});
            return (
              <div
                key={i}
                style={{
                  padding: '12px 28px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.10)',
                  border: '1.5px solid rgba(255,255,255,0.15)',
                  fontSize: 28,
                  fontWeight: 700,
                  color: '#f0f2f0',
                  whiteSpace: 'nowrap',
                  opacity: Math.min(1, p * 2),
                  transform: `translateY(${(1 - p) * 14}px) scale(${0.9 + 0.1 * p})`,
                }}
              >
                {topic}
              </div>
            );
          })}
        </div>
      ) : null}

      {/* subscribe button */}
      <div
        style={{
          marginTop: 34,
          minWidth: 360,
          height: 88,
          padding: '0 60px',
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(180deg, #9af4be 0%, #58db93 55%, #3fca84 100%)',
          color: '#06130b',
          fontSize: 38,
          fontWeight: 800,
          letterSpacing: '-0.01em',
          boxShadow: '0 18px 44px rgba(80,220,150,0.34), inset 0 2px 0 rgba(255,255,255,0.45)',
          opacity: Math.min(1, btnIn * 2),
          transform: `scale(${btnIn * pulse})`,
        }}
      >
        {visual.followText}

      </div>
    </div>
  );
};
