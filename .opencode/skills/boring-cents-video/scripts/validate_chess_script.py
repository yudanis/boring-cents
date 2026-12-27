#!/usr/bin/env python3
"""Validate a Boring Cents chess script before rendering.

Checks:
- every consecutive frame inside a chess scene is a legal single ply
  (or an annotation-only change on the same FEN);
- all FENs are legal positions;
- frame `at` values are ordered, in-bounds, and gaps are >= 0.9s;
- chess scenes with frames end with the top-level FEN matching the last frame;
- voiceover files referenced by scenes exist;
- optional PGN file has legal lines.

Usage:
  python3 validate_chess_script.py src/data/<slug>.narrated.json [--pgn src/data/<slug>.pgn]

Requires python-chess (`pip install python-chess`). If unavailable, set PYTHONPATH
to a directory containing it.
"""
import argparse
import io
import json
import os
import sys

try:
    import chess
    import chess.pgn
except ImportError:
    print("ERROR: python-chess is required (pip install python-chess)", file=sys.stderr)
    sys.exit(1)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--pgn")
    ap.add_argument("--min-gap", type=float, default=0.9)
    args = ap.parse_args()

    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
    script = json.load(open(args.script))
    errors = []
    warnings = []
    total = 0.0
    scenes = script.get("scenes", [])

    for si, scene in enumerate(scenes, 1):
        dur = float(scene.get("duration", 0))
        total += dur
        vis = scene.get("visual", {})
        label = f"scene {si} ({vis.get('type')})"

        vo = scene.get("voiceover")
        if vo:
            p = os.path.join(root, "public", vo.lstrip("/"))
            if not os.path.exists(p):
                errors.append(f"{label}: missing voiceover {p}")

        if vis.get("type") != "chess":
            continue

        frames = vis.get("frames") or []
        if not frames:
            warnings.append(f"{label}: no frames[] (static board)")
            try:
                chess.Board(vis["fen"])
            except Exception as e:
                errors.append(f"{label}: invalid FEN: {e}")
            continue

        prev_board = None
        prev_at = None
        for fi, fr in enumerate(frames):
            flabel = f"{label} frame {fi}"
            try:
                board = chess.Board(fr["fen"])
            except Exception as e:
                errors.append(f"{flabel}: invalid FEN: {e}")
                prev_board = None
                continue

            at = float(fr.get("at", 0))
            if fi == 0 and at != 0:
                errors.append(f"{flabel}: first frame at={at}, expected 0")
            if prev_at is not None:
                gap = at - prev_at
                if gap <= 0:
                    errors.append(f"{flabel}: at={at} is not after previous {prev_at}")
                elif gap < args.min_gap:
                    errors.append(f"{flabel}: gap {gap:.2f}s < {args.min_gap}s")
            if at >= dur:
                errors.append(f"{flabel}: at={at} >= scene duration {dur}")
            prev_at = at

            if prev_board is not None:
                if board.fen() != prev_board.fen():
                    # Find a legal move between the two positions.
                    legal = None
                    for mv in prev_board.legal_moves:
                        prev_board.push(mv)
                        same = prev_board.fen() == board.fen()
                        prev_board.pop()
                        if same:
                            legal = mv
                            break
                    if legal is None:
                        errors.append(
                            f"{flabel}: NOT a single legal ply from previous FEN\n"
                            f"    prev: {prev_board.fen()}\n    curr: {board.fen()}"
                        )
                    prev_board = board
            else:
                prev_board = board

        last_fen = frames[-1].get("fen")
        if last_fen and vis.get("fen") and vis["fen"] != last_fen:
            errors.append(f"{label}: top-level fen does not match last frame")

    if args.pgn:
        with open(args.pgn) as f:
            game = chess.pgn.read_game(f)
            gi = 0
            while game:
                gi += 1
                b = game.board()
                n = 0
                for mv in game.mainline_moves():
                    if mv not in b.legal_moves:
                        errors.append(f"PGN game {gi}: illegal move {mv} at ply {n + 1}")
                        break
                    b.push(mv)
                    n += 1
                print(f"PGN game {gi}: {game.headers.get('Event', '?')} · {n} plies · final {b.fen()}")
                game = chess.pgn.read_game(f)

    mins, secs = divmod(round(total, 2), 60)
    print(f"Scenes: {len(scenes)} · total {total:.2f}s ({int(mins)}:{secs:05.2f})")
    for w in warnings:
        print("WARN:", w)
    for e in errors:
        print("FAIL:", e)
    if errors:
        print(f"\n{len(errors)} error(s). Fix before rendering.")
        return 1
    print("PASS: all chess transitions are legal single plies; timings and audio files OK.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
