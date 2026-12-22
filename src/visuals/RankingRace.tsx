import React from 'react';
import {AbsoluteFill, Img, interpolate, useCurrentFrame} from 'remotion';
import type {RankingVisual} from '../schema';

const FALLBACK_COLORS = [
  '#c9a227',
  '#d9534f',
  '#4f7cac',
  '#6b3fa0',
  '#7cb342',
  '#d65fa5',
  '#8d5b3e',
  '#4b9aa6',
  '#3d7a4c',
  '#c95b7b',
  '#8e2f45',
  '#274b8f',
  '#9b7fc7',
];

const FLAG_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla", sans-serif';

const flagText = (flag?: string): string => {
  const f = String(flag ?? '').trim();
  if (!f) return '';
  if (/^[a-zA-Z]{2}$/.test(f)) {
    return f
      .toUpperCase()
      .split('')
      .map((ch) => String.fromCodePoint(0x1f1e6 + ch.charCodeAt(0) - 65))
      .join('');
  }
  return f;
};

const isImageFlag = (flag?: string): boolean => /^https?:\/\//i.test(String(flag ?? '').trim());

const valueAt = (
  values: {year: number; value: number}[],
  year: number,
): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a.year - b.year);
  if (year <= sorted[0].year) return sorted[0].value;
  if (year >= sorted[sorted.length - 1].year) return sorted[sorted.length - 1].value;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (year >= a.year && year <= b.year) {
      const t = b.year === a.year ? 0 : (year - a.year) / (b.year - a.year);
      return a.value + (b.value - a.value) * t;
    }
  }
  return sorted[sorted.length - 1].value;
};

const formatValue = (value: number): string => {
  const rounded = Math.abs(value - Math.round(value)) < 0.05 ? Math.round(value) : Math.round(value * 10) / 10;
  return rounded.toLocaleString('en-US');
};

/**
 * Light-theme horizontal bar-chart race, modeled after the reference style:
 * bold title, ranked colored bars with flags/values, animated year + side
 * commentary, and a bottom disclaimer.
 */
export const RankingRace: React.FC<{visual: RankingVisual; frames: number}> = ({
  visual,
  frames,
}) => {
  const frame = useCurrentFrame();
  const years = Array.from(
    new Set(visual.entities.flatMap((entity) => entity.values.map((v) => v.year))),
  ).sort((a, b) => a - b);
  const firstYear = years[0] ?? new Date().getFullYear();
  const lastYear = years[years.length - 1] ?? firstYear;
  const progress = frames > 1 ? Math.min(1, Math.max(0, frame / (frames - 1))) : 0;
  // Finish the race slightly before the last frame so the final standings hold
  // instead of cutting off the instant the last year appears.
  const raceProgress = Math.min(1, progress / 0.93);
  const yearFloat = firstYear + (lastYear - firstYear) * raceProgress;
  const currentYear = Math.round(yearFloat);
  // Soft fade to the light background at the very end (smoother outro).
  const outroFade = interpolate(
    frame,
    [Math.max(0, frames - 14), Math.max(1, frames - 1)],
    [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const allValues = visual.entities.flatMap((entity) => entity.values.map((v) => v.value));
  const allIntegers = allValues.every((v) => Number.isInteger(v));
  const displayValue = (value: number): string =>
    allIntegers ? Math.round(value).toLocaleString('en-US') : formatValue(value);

  const ranked = visual.entities
    .map((entity, index) => ({
      ...entity,
      index,
      current: valueAt(entity.values, yearFloat),
    }))
    .sort((a, b) => b.current - a.current || a.index - b.index)
    .slice(0, visual.maxBars);
  const currentMax = Math.max(1e-9, ...ranked.map((entity) => entity.current));

  const steps = [...(visual.steps ?? [])].sort((a, b) => a.year - b.year);
  const activeStep =
    steps.filter((step) => step.year <= currentYear).slice(-1)[0] ?? steps[0] ?? null;

  const title = String(visual.title ?? '').trim();
  const titleSize = title.length > 58 ? 46 : title.length > 44 ? 52 : 58;
  const rowTop = 250;
  const rowBottom = 250;
  const chartHeight = 1920 - rowTop - rowBottom;
  const count = Math.max(1, ranked.length);
  // Spread the rows across the whole chart area instead of stacking them at
  // the top and leaving a huge empty block above the disclaimer.
  const rowHeight = Math.min(160, chartHeight / count);
  const barHeight = Math.min(90, Math.max(34, rowHeight * 0.66));
  const blockTop = rowTop + Math.max(0, (chartHeight - rowHeight * count) / 2);
  const introScale = Math.min(1, frame / 20);
  const chartWidth = 742;
  // Leave room for the flag + value inside the chart column so big numbers
  // never run into the year / commentary panel on the right.
  const maxBarWidth = 480;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#f2f2f1',
        color: '#171717',
        fontFamily: '"Plus Jakarta Sans", Inter, Helvetica, Arial, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* subtle top glint + bottom shading for a clean data-video look */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, #f7f7f6 0%, #f1f1f0 36%, #ededec 100%)',
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: 44,
          left: 34,
          right: 34,
          textAlign: 'center',
          fontSize: titleSize,
          lineHeight: 1.1,
          fontWeight: 900,
          letterSpacing: '-0.025em',
          color: '#141414',
          whiteSpace: 'pre-wrap',
          textShadow: '0 1px 0 rgba(255,255,255,0.8)',
        }}
      >
        {title}
      </div>

      {/* horizontal rule under title */}
      <div
        style={{
          position: 'absolute',
          top: 214,
          left: 28,
          right: 28,
          height: 2,
          background: 'rgba(0,0,0,0.08)',
        }}
      />

      {/* ranked bars */}
      <div style={{position: 'absolute', left: 26, top: blockTop, width: chartWidth, height: chartHeight}}>
        {ranked.map((entity, rank) => {
          const color = entity.color || FALLBACK_COLORS[entity.index % FALLBACK_COLORS.length];
          // Bar length must stay proportional to the value. No large minimum
          // width — otherwise every smaller bar collapses to the same size.
          const rawWidth = Math.max(0, entity.current / currentMax) * maxBarWidth;
          const width = Math.max(rawWidth > 0 ? 2 : 0, rawWidth * introScale);
          const nameFontSize = Math.max(18, Math.min(25, barHeight * 0.4));
          const nameNeedsWidth = entity.name.length * nameFontSize * 0.58 + 26;
          const nameInside = rawWidth >= nameNeedsWidth && rawWidth >= 96;
          const flag = flagText(entity.flag);
          return (
            <div
              key={`${entity.name}-${entity.index}`}
              style={{
                position: 'absolute',
                left: 0,
                top: rank * rowHeight,
                height: barHeight,
                width: chartWidth,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  width,
                  height: barHeight,
                  display: 'flex',
                  alignItems: 'center',
                  background: color,
                  borderRadius: 4,
                  boxShadow: '0 2px 0 rgba(0,0,0,0.12)',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {nameInside ? (
                  <span
                    style={{
                      paddingLeft: 12,
                      paddingRight: 8,
                      fontSize: nameFontSize,
                      fontWeight: 800,
                      color: '#ffffff',
                      letterSpacing: '-0.01em',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      textShadow: '0 1px 2px rgba(0,0,0,0.25)',
                    }}
                  >
                    {entity.name}
                  </span>
                ) : null}
              </div>
              {!nameInside ? (
                <span
                  style={{
                    marginLeft: 8,
                    maxWidth: 190,
                    fontSize: nameFontSize,
                    fontWeight: 800,
                    color: '#1f1f1f',
                    letterSpacing: '-0.01em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    flexShrink: 1,
                  }}
                >
                  {entity.name}
                </span>
              ) : null}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginLeft: nameInside ? 10 : 8,
                  flexShrink: 0,
                }}
              >
                {entity.flag && isImageFlag(entity.flag) ? (
                  <Img
                    src={String(entity.flag).trim()}
                    style={{width: 38, height: 26, objectFit: 'contain'}}
                  />
                ) : flag ? (
                  <span
                    style={{
                      fontFamily: FLAG_FONT,
                      fontSize: Math.max(22, Math.min(34, barHeight * 0.5)),
                      lineHeight: 1,
                    }}
                  >
                    {flag}
                  </span>
                ) : null}
                <span
                  style={{
                    fontSize: Math.max(21, Math.min(30, barHeight * 0.46)),
                    fontWeight: 800,
                    color: '#181818',
                    letterSpacing: '-0.02em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {displayValue(entity.current)}
                </span>
                {visual.unit ? (
                  <span
                    style={{
                      fontSize: Math.max(13, Math.min(17, barHeight * 0.27)),
                      fontWeight: 700,
                      color: '#555',
                      marginLeft: -3,
                    }}
                  >
                    {visual.unit}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* year + side commentary */}
      <div
        style={{
          position: 'absolute',
          left: 752,
          top: rowTop + 64,
          width: 294,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: 72,
            lineHeight: 1,
            fontWeight: 900,
            letterSpacing: '-0.04em',
            color: '#2f2f2f',
            marginBottom: 58,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {currentYear}
        </div>
        {activeStep ? (
          <div
            style={{
              fontSize: 33,
              lineHeight: 1.28,
              fontWeight: 800,
              letterSpacing: '-0.015em',
              color: '#222222',
              minHeight: 190,
            }}
          >
            {activeStep.text}
          </div>
        ) : null}
        {/* faint decorative sparkline */}
        <svg
          width="180"
          height="100"
          viewBox="0 0 180 100"
          style={{marginTop: 18, opacity: 0.32}}
          aria-hidden="true"
        >
          <polyline
            points="10,78 48,58 78,68 108,40 140,50 170,20"
            fill="none"
            stroke="#8d8d8d"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="430"
            strokeDashoffset={430 - 430 * progress}
          />
          {[
            [10, 78],
            [48, 58],
            [78, 68],
            [108, 40],
            [140, 50],
            [170, 20],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="5" fill="#9b9b9b" />
          ))}
        </svg>
      </div>

      {visual.disclaimer ? (
        <div
          style={{
            position: 'absolute',
            left: 34,
            right: 34,
            bottom: 34,
            textAlign: 'center',
            fontSize: 19,
            lineHeight: 1.32,
            fontWeight: 600,
            color: '#2c2c2c',
            whiteSpace: 'pre-wrap',
          }}
        >
          {visual.disclaimer}
        </div>
      ) : null}

      {/* smooth closing fade — the final year holds before the video ends */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: '#f2f2f1',
          opacity: outroFade,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};
