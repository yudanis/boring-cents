import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp, easeOut, springIn} from '../lib/anim';
import {rgba, toneColor} from '../lib/theme';
import type {ChessVisual, Tone} from '../schema';

const BOARD_SIZE = 800;
const SQUARE_SIZE = BOARD_SIZE / 8;
const PIECE_GLYPHS: Record<string, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};
const PIECE_FONT =
  '"Apple Symbols", "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", sans-serif';

type Piece = {
  square: string;
  file: number;
  rank: number;
  type: string;
  color: 'w' | 'b';
};

type BoardPosition = {
  pieces: Piece[];
  turn: 'w' | 'b';
};

type GridPos = {col: number; row: number};

type Actor = {
  key: string;
  color: 'w' | 'b';
  type: string;
  from: GridPos;
  to: GridPos;
  mode: 'stationary' | 'move' | 'capture' | 'spawn';
};

type ChessState = {
  fen: string;
  lastMove?: {from: string; to: string};
  highlights: ChessVisual['highlights'];
  arrows: ChessVisual['arrows'];
  moveLabel?: string;
  stamp?: string;
};

const parseFen = (fen: string): BoardPosition => {
  const [placement = '', turn = 'w'] = String(fen ?? '').trim().split(/\s+/);
  const rows = placement.split('/');
  const pieces: Piece[] = [];
  rows.forEach((row, rowIndex) => {
    if (rowIndex > 7) return;
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        file += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase();
      if (!PIECE_GLYPHS[lower] || file > 7) {
        file++;
        continue;
      }
      const rank = 8 - rowIndex;
      pieces.push({
        square: `${'abcdefgh'[file]}${rank}`,
        file,
        rank,
        type: lower,
        color: ch === ch.toUpperCase() ? 'w' : 'b',
      });
      file++;
    }
  });
  return {pieces, turn: turn === 'b' ? 'b' : 'w'};
};

const squareToGrid = (
  square: string,
  orientation: 'white' | 'black',
): GridPos => {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  if (orientation === 'black') {
    return {col: 7 - file, row: rank - 1};
  }
  return {col: file, row: 8 - rank};
};

const squareCenter = (square: string, orientation: 'white' | 'black') => {
  const {col, row} = squareToGrid(square, orientation);
  return {
    x: col * SQUARE_SIZE + SQUARE_SIZE / 2,
    y: row * SQUARE_SIZE + SQUARE_SIZE / 2,
  };
};

/**
 * Build piece actors that migrate from `fromFen` to `toFen`. Identical pieces
 * on the same square stay put; moved pieces are matched by nearest square of
 * the same colour + type; captured pieces fade out and new pieces fade in.
 */
const buildActors = (
  fromFen: string,
  toFen: string,
  orientation: 'white' | 'black',
  progress: number,
): {actor: Actor; col: number; row: number; opacity: number; zIndex: number}[] => {
  const prev = parseFen(fromFen).pieces.map((p, idx) => ({...p, idx, used: false}));
  const next = parseFen(toFen).pieces.map((p, idx) => ({...p, idx, matched: false}));
  const actors: Actor[] = [];

  // 1) Stationary pieces: same colour, type and square.
  for (const target of next) {
    const same = prev.find(
      (p) =>
        !p.used &&
        p.square === target.square &&
        p.color === target.color &&
        p.type === target.type,
    );
    if (same) {
      same.used = true;
      target.matched = true;
      const g = squareToGrid(target.square, orientation);
      actors.push({
        key: `stay-${target.idx}-${target.square}`,
        color: target.color,
        type: target.type,
        from: g,
        to: g,
        mode: 'stationary',
      });
    }
  }

  // 2) Moving pieces: nearest unused source piece of the same colour/type.
  for (const target of next) {
    if (target.matched) continue;
    const toGrid = squareToGrid(target.square, orientation);
    let best: (typeof prev)[number] | null = null;
    let bestDist = Infinity;
    for (const candidate of prev) {
      if (candidate.used || candidate.color !== target.color || candidate.type !== target.type) {
        continue;
      }
      const fromGrid = squareToGrid(candidate.square, orientation);
      const dist = Math.hypot(fromGrid.col - toGrid.col, fromGrid.row - toGrid.row);
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
    if (best) {
      best.used = true;
      target.matched = true;
      actors.push({
        key: `move-${target.idx}-${best.square}-${target.square}`,
        color: target.color,
        type: target.type,
        from: squareToGrid(best.square, orientation),
        to: toGrid,
        mode: 'move',
      });
    } else {
      target.matched = true;
      actors.push({
        key: `spawn-${target.idx}-${target.square}`,
        color: target.color,
        type: target.type,
        from: toGrid,
        to: toGrid,
        mode: 'spawn',
      });
    }
  }

  // 3) Leftover source pieces were captured.
  for (const leftover of prev) {
    if (leftover.used) continue;
    const g = squareToGrid(leftover.square, orientation);
    actors.push({
      key: `capture-${leftover.idx}-${leftover.square}`,
      color: leftover.color,
      type: leftover.type,
      from: g,
      to: g,
      mode: 'capture',
    });
  }

  return actors.map((actor) => {
    if (actor.mode === 'capture') {
      const opacity = 1 - clamp((progress - 0.2) / 0.55);
      return {
        actor,
        col: actor.from.col,
        row: actor.from.row,
        opacity,
        zIndex: 2,
      };
    }
    if (actor.mode === 'spawn') {
      return {
        actor,
        col: actor.to.col,
        row: actor.to.row,
        opacity: clamp((progress - 0.55) / 0.45),
        zIndex: 3,
      };
    }
    const col = actor.from.col + (actor.to.col - actor.from.col) * progress;
    const row = actor.from.row + (actor.to.row - actor.from.row) * progress;
    return {
      actor,
      col,
      row,
      opacity: 1,
      zIndex: actor.mode === 'move' ? 5 : 3,
    };
  });
};

/** Pick the active board state and interpolate from the previous one. */
const resolveSceneState = (
  visual: ChessVisual,
  frame: number,
  fps: number,
  previousFen?: string,
) => {
  const frames = [...(visual.frames ?? [])].sort((a, b) => a.at - b.at);
  if (frames.length === 0) {
    const current: ChessState = {
      fen: visual.fen,
      lastMove: visual.lastMove,
      highlights: visual.highlights,
      arrows: visual.arrows,
      moveLabel: visual.moveLabel,
      stamp: visual.stamp,
    };
    const fromFen = previousFen && previousFen !== visual.fen ? previousFen : visual.fen;
    const progress = fromFen === visual.fen ? 1 : easeOut(frame, 0, 21);
    return {current, fromFen, progress, stateIndex: 0, localFrame: frame, isSequence: false};
  }

  const t = frame / fps;
  let stateIndex = 0;
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].at <= t + 1e-6) stateIndex = i;
  }
  const active = frames[stateIndex];
  const current: ChessState = {
    fen: active.fen,
    lastMove: active.lastMove,
    highlights: active.highlights,
    arrows: active.arrows,
    moveLabel: active.moveLabel ?? visual.moveLabel,
    stamp: active.stamp,
  };
  const atFrame = Math.round(active.at * fps);
  const fromFen =
    stateIndex === 0 ? previousFen ?? active.fen : frames[stateIndex - 1].fen;
  const startFrame = stateIndex === 0 ? 0 : atFrame;
  const progress =
    fromFen === active.fen ? 1 : easeOut(frame, startFrame, stateIndex === 0 ? 21 : 16);
  const localFrame = Math.max(0, frame - (stateIndex === 0 ? 0 : atFrame));
  return {current, fromFen, progress, stateIndex, localFrame, isSequence: true};
};

type PlayerInfo = {name: string; rating?: number; country?: string};

const PlayerBar: React.FC<{
  player?: PlayerInfo;
  side: 'white' | 'black';
  badge?: React.ReactNode;
}> = ({player, side, badge}) => {
  return (
    <div
      style={{
        width: BOARD_SIZE,
        height: 64,
        boxSizing: 'border-box',
        padding: '0 20px',
        borderRadius: 18,
        background:
          'linear-gradient(180deg, rgba(255,255,255,0.075) 0%, rgba(255,255,255,0.025) 100%)',
        border: '1.5px solid rgba(255,255,255,0.11)',
        boxShadow: '0 12px 30px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.06)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 14, minWidth: 0}}>
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: '50%',
            flexShrink: 0,
            background: side === 'white' ? '#f5f1e6' : '#15181d',
            border:
              side === 'white'
                ? '2px solid rgba(0,0,0,0.45)'
                : '2px solid rgba(255,255,255,0.42)',
            boxShadow:
              side === 'white'
                ? '0 0 16px rgba(255,255,255,0.22)'
                : '0 0 16px rgba(0,0,0,0.55)',
          }}
        />
        <span
          style={{
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            color: '#f5f6f4',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {player?.name ?? (side === 'white' ? 'White' : 'Black')}
        </span>
        {player?.rating !== undefined ? (
          <span
            style={{
              fontSize: 23,
              fontWeight: 750,
              color: 'rgba(255,255,255,0.56)',
              background: 'rgba(255,255,255,0.07)',
              border: '1px solid rgba(255,255,255,0.10)',
              borderRadius: 999,
              padding: '3px 12px',
              fontVariantNumeric: 'tabular-nums',
              flexShrink: 0,
            }}
          >
            {player.rating}
          </span>
        ) : null}
      </div>
      {badge ?? null}
    </div>
  );
};

/**
 * Animated chess position with last-move tint, tactical arrows, danger rings,
 * player bars and a bold stamp. Consecutive chess scenes pass `previousFen`
 * so pieces glide smoothly from the previous position instead of cutting.
 */
export const ChessBoard: React.FC<{visual: ChessVisual; previousFen?: string}> = ({
  visual,
  previousFen,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const orientation = visual.orientation ?? 'white';
  const {current, fromFen, progress, localFrame} = resolveSceneState(
    visual,
    frame,
    fps,
    previousFen,
  );
  const {turn} = parseFen(current.fen);

  // Keep the board fixed on screen after the first scene; only pieces move.
  const boardIn = previousFen
    ? 1
    : springIn(frame, fps, 0, {damping: 15, stiffness: 110, mass: 0.85});

  const lastMoveSquares = current.lastMove
    ? [current.lastMove.from, current.lastMove.to]
    : [];

  const badgeIn = springIn(localFrame, fps, 8, {damping: 10, stiffness: 170});
  const moveBadge = current.moveLabel ? (
    <div
      style={{
        padding: '7px 16px',
        borderRadius: 12,
        background: rgba(toneColor(visual.moveTone), 0.18),
        border: `1.5px solid ${rgba(toneColor(visual.moveTone), 0.68)}`,
        color: toneColor(visual.moveTone),
        fontSize: 28,
        fontWeight: 900,
        letterSpacing: '-0.01em',
        flexShrink: 0,
        whiteSpace: 'nowrap',
        opacity: Math.min(1, badgeIn * 2),
        transform: `translateX(${(1 - badgeIn) * 18}px) scale(${0.92 + 0.08 * badgeIn})`,
        boxShadow: `0 0 24px ${rgba(toneColor(visual.moveTone), 0.2)}`,
      }}
    >
      {current.moveLabel}
    </div>
  ) : null;

  // If it's White to move, Black just moved, so the notation sits on Black's bar.
  // The move badge sits on the player bar of the side that just moved.
  // `turn` is the side to move now, so the last mover is the opposite color.
  const badgeOnTop =
    orientation === 'white' ? turn === 'w' : turn === 'b';

  const renderSquare = (file: number, rank: number) => {
    const square = `${'abcdefgh'[file]}${rank}`;
    const {col, row} = squareToGrid(square, orientation);
    const isDark = (file + rank) % 2 === 1;
    const isLastMove = lastMoveSquares.includes(square);
    const highlights = current.highlights.filter((h) => h.square === square);
    const isBottomRow = row === 7;
    const isLeftCol = col === 0;
    const labelColor = isDark ? 'rgba(255,255,255,0.68)' : 'rgba(20,24,18,0.55)';
    return (
      <div
        key={square}
        style={{
          position: 'absolute',
          left: col * SQUARE_SIZE,
          top: row * SQUARE_SIZE,
          width: SQUARE_SIZE,
          height: SQUARE_SIZE,
          background: isDark
            ? 'linear-gradient(145deg, #6f8f5a 0%, #648450 100%)'
            : 'linear-gradient(145deg, #eee7d3 0%, #e5dcc4 100%)',
          boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,0.10)',
        }}
      >
        {isLastMove ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(255, 213, 74, 0.46)',
              boxShadow: 'inset 0 0 0 4px rgba(255, 213, 74, 0.55)',
            }}
          />
        ) : null}
        {highlights.map((h, i) => {
          const colHex = toneColor(h.tone as Tone);
          const pulse = 0.85 + 0.15 * Math.sin(frame / 16 + i);
          if (h.kind === 'fill') {
            return (
              <div
                key={`${h.square}-fill-${i}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: rgba(colHex, 0.4 * pulse),
                  boxShadow: `inset 0 0 34px ${rgba(colHex, 0.75 * pulse)}`,
                }}
              />
            );
          }
          return (
            <div
              key={`${h.square}-ring-${i}`}
              style={{
                position: 'absolute',
                inset: 5,
                borderRadius: 12,
                border: `7px solid ${colHex}`,
                boxSizing: 'border-box',
                boxShadow: `0 0 0 2px rgba(0,0,0,0.28), inset 0 0 28px ${rgba(
                  colHex,
                  0.55 * pulse,
                )}, 0 0 26px ${rgba(colHex, 0.6 * pulse)}`,
                opacity: pulse,
              }}
            />
          );
        })}
        {isLeftCol ? (
          <span
            style={{
              position: 'absolute',
              left: 7,
              top: 4,
              fontSize: 19,
              lineHeight: 1,
              fontWeight: 800,
              color: labelColor,
              fontFamily: '"Plus Jakarta Sans", Inter, sans-serif',
            }}
          >
            {rank}
          </span>
        ) : null}
        {isBottomRow ? (
          <span
            style={{
              position: 'absolute',
              right: 7,
              bottom: 4,
              fontSize: 19,
              lineHeight: 1,
              fontWeight: 800,
              color: labelColor,
              fontFamily: '"Plus Jakarta Sans", Inter, sans-serif',
            }}
          >
            {'abcdefgh'[file]}
          </span>
        ) : null}
      </div>
    );
  };

  const squares = [];
  for (let rank = 8; rank >= 1; rank--) {
    for (let file = 0; file < 8; file++) {
      squares.push(renderSquare(file, rank));
    }
  }

  const actors = buildActors(fromFen, current.fen, orientation, progress);

  const arrows = current.arrows.map((arrow, index) => {
    const start = squareCenter(arrow.from, orientation);
    const end = squareCenter(arrow.to, orientation);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const startTrim = 34;
    const endTrim = 30;
    const x1 = start.x + ux * startTrim;
    const y1 = start.y + uy * startTrim;
    const x2 = end.x - ux * endTrim;
    const y2 = end.y - uy * endTrim;
    const headLength = 34;
    const headHalf = 19;
    const baseX = x2 - ux * headLength;
    const baseY = y2 - uy * headLength;
    const tipX = x2 + ux * 4;
    const tipY = y2 + uy * 4;
    const col = toneColor(arrow.tone);
    const draw = easeOut(localFrame, 8 + index * 4, 14);
    const lineOpacity = Math.min(1, draw * 2.2);
    const headOpacity = Math.max(0, Math.min(1, (draw - 0.35) / 0.65));
    return (
      <g key={`${arrow.from}-${arrow.to}-${index}`} opacity={lineOpacity}>
        <line
          x1={x1}
          y1={y1}
          x2={baseX}
          y2={baseY}
          stroke="rgba(0,0,0,0.45)"
          strokeWidth={arrow.width + 7}
          strokeLinecap="round"
        />
        <line
          x1={x1}
          y1={y1}
          x2={baseX}
          y2={baseY}
          stroke={col}
          strokeWidth={arrow.width}
          strokeLinecap="round"
        />
        <polygon
          points={`${tipX},${tipY} ${baseX + px * headHalf},${
            baseY + py * headHalf
          } ${baseX - px * headHalf},${baseY - py * headHalf}`}
          fill={col}
          stroke="rgba(0,0,0,0.35)"
          strokeWidth={3}
          strokeLinejoin="round"
          opacity={headOpacity}
        />
      </g>
    );
  });

  const stampIn = springIn(localFrame, fps, 8, {damping: 9, stiffness: 180});

  return (
    <div
      style={{
        width: 900,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        opacity: Math.min(1, boardIn * 2),
        transform: `translateY(${(1 - boardIn) * 28}px) scale(${0.965 + 0.035 * boardIn})`,
      }}
    >
      <PlayerBar
        player={visual.players?.top}
        side="black"
        badge={badgeOnTop ? moveBadge : null}
      />

      <div
        style={{
          position: 'relative',
          width: BOARD_SIZE,
          height: BOARD_SIZE,
          borderRadius: 22,
          overflow: 'visible',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 22,
            overflow: 'hidden',
            boxShadow:
              '0 30px 80px rgba(0,0,0,0.62), 0 0 0 3px rgba(255,255,255,0.10), 0 0 70px rgba(255,200,87,0.08)',
            background: '#e5dcc4',
          }}
        >
          {squares}
          {actors.map(({actor, col, row, opacity, zIndex}) => {
            const isWhite = actor.color === 'w';
            return (
              <div
                key={actor.key}
                style={{
                  position: 'absolute',
                  left: col * SQUARE_SIZE,
                  top: row * SQUARE_SIZE,
                  width: SQUARE_SIZE,
                  height: SQUARE_SIZE,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex,
                  opacity,
                  pointerEvents: 'none',
                  filter:
                    actor.mode === 'move' && progress < 1
                      ? 'drop-shadow(0 8px 10px rgba(0,0,0,0.35))'
                      : undefined,
                }}
              >
                <span
                  style={{
                    fontFamily: PIECE_FONT,
                    fontSize: 88,
                    lineHeight: 1,
                    color: isWhite ? '#fbf8ef' : '#171a1f',
                    WebkitTextStroke: isWhite
                      ? '1.5px rgba(20,20,20,0.42)'
                      : '2px rgba(255,255,255,0.42)',
                    textShadow: isWhite
                      ? '0 4px 4px rgba(0,0,0,0.42)'
                      : '0 4px 5px rgba(0,0,0,0.38)',
                    transform: 'translateY(-3px)',
                  }}
                >
                  {PIECE_GLYPHS[actor.type]}
                </span>
              </div>
            );
          })}
          <svg
            width={BOARD_SIZE}
            height={BOARD_SIZE}
            viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
            style={{position: 'absolute', inset: 0, zIndex: 6, pointerEvents: 'none'}}
          >
            {arrows}
          </svg>
        </div>

        {current.stamp ? (
          <div
            style={{
              position: 'absolute',
              top: -23,
              left: '50%',
              zIndex: 8,
              transform: `translateX(-50%) rotate(-2deg) scale(${0.82 + 0.18 * stampIn})`,
              opacity: Math.min(1, stampIn * 2),
              padding: '11px 26px',
              borderRadius: 14,
              background: toneColor(visual.stampTone),
              color: '#07100b',
              border: '3px solid rgba(255,255,255,0.5)',
              boxShadow: `0 10px 30px rgba(0,0,0,0.45), 0 0 36px ${rgba(
                toneColor(visual.stampTone),
                0.45,
              )}`,
              fontSize: 31,
              lineHeight: 1,
              fontWeight: 900,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {current.stamp}
          </div>
        ) : null}
      </div>

      <PlayerBar
        player={visual.players?.bottom}
        side="white"
        badge={badgeOnTop ? null : moveBadge}
      />
    </div>
  );
};
