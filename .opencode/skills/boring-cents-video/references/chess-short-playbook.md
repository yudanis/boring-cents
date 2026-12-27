# Chess Short / Tutorial Playbook

## Visual system

- Board lives in a `chess` scene (`ChessVisualSchema`, `src/visuals/ChessBoard.tsx`).
- **Orientation:** put the learner's color at the bottom. White-repertoire lessons use `orientation: 'white'`; Black-repertoire lessons (e.g. Caro-Kann) use `orientation: 'black'` on every chess scene. When flipping, swap `players.top` / `players.bottom` to match the physical board (Black at bottom for `black`). Arrows, highlights, and notation square coordinates rotate automatically. `ChessBoard` puts the move badge on the bar of the side that just moved in either orientation.
- `ChessBoard` animates piece movement by interpolating from `previousFen` when the prior scene is also chess. Chess scenes are always opaque in `src/Episode.tsx`; never add fade transitions to hide a jump.
- If the next scene starts from an unrelated position, insert a non-chess separator scene (quote/checklist) so pieces don’t morph across the board.
- `frames[]` holds timed positions within one chess scene. Each frame has `at`, `fen`, `lastMove`, optional `highlights`, `arrows`, `moveLabel`, `stamp`.
- Colors/tone: green = the move just played or good move, red = threat/danger/mistake, gold = secondary key square. Keep arrow widths ~12–15.
- Stamps: short ALL-CAPS labels on the board edge, e.g. `CHECKMATE IN 7`, `TRICKY`, `DEADLY TRAP`, `SAFE`. Use `stampTone: 'red'` in trap scenes, `green` for good setups.
- Player bars: generic lessons use `White` / `Black`; historical games use real names + ratings/country if known.
- Notation badge (`moveLabel`): exact SAN including move number and `...` for Black (`3...Nd4`, `7...Nf3#`).

## Building FEN sequences

Use `python-chess`:

```python
import chess
b = chess.Board()
for san in ["e4", "e5", "Nf3", "Nc6", "Bc4"]:
    mv = b.parse_san(san)
    print(san, mv.from_square, mv.to_square, b.fen())
    b.push(mv)
```

Store the resulting per-ply data in a temp JSON map and have the builder emit frames from it. Never hand-type a FEN when a move is involved.

Save the full lines in `src/data/<slug>.pgn` with headers (`Event`, `Site`, `Date`, `White`, `Black`, `Result`, `ECO`, `Opening`, optional `Variation`, `Annotator`). Validate every game twice — once when building plies, once from the saved PGN.

## Scene structure that works

Beginner opening tutorial (2–4 min):
1. **Hook** — final mate/trap position (no setup), headline “N moves. 1 deadly trap.” Kicker names the opening + beginner guide. Stamp e.g. “CHECKMATE IN 7”.
2. **Quote/callout** — opening moves + 3-word framework (`Center · Development · King safety`).
3. **Rule 1 setup** — build the opening one ply per frame; stamp key squares. End on the full setup.
4. **Rule 2 why** — show the bishop’s target (`Bc4` → `f7` arrow/ring) and Black’s mirror.
5. **Rule 1 center** — `c3`, `d4`, exchanges; show the big center visually.
6. **Defense/development** — answer check while developing; trade, recapture, castle.
7. **Rule 3 king safety** — castle and connect rook (`Re1`); final quiet position.
8. **Trap intro quote** — set up the trap in 1 line.
9. **Trap** — replay from the setup one ply at a time, each bad/greedy move with its own frame and emoji/stamp; end on checkmate, final board stays.
10. **Safe answer quote** — short lines: `3...Nd4?!`, `4.Nxd4! exd4`, `5.O-O`.
11. **Checklist** — 3 rules + 1 trap; final comment prompt in captions/visual.
12. **Outro** — single `Follow for more beginner chess` (the only follow CTA).

Visual storytelling:
- Open each chess scene on the position that matters (usually the first frame is the setup with the previous move highlighted).
- One idea per frame; highlight the squares/arrows that the caption names.
- Keep the final mate/board visible during the payoff.
- Prefer quote/callout scenes as separators when jumping positions, not black/empty transitions.

## Timing pass

When captions are narrated, each caption gets `at` (seconds from scene start). For each chess frame tied to a caption `C`:
- `at = round(max(0.5, C.at - 0.08), 2)`
- clamp to `scene.duration - 0.25` (or renderer-safe margin)
- frame 0 is `at: 0`
- verify gaps ≥ 0.9s; retime or shorten captions if a gap is too tight.

The timed builder must copy `voiceover` paths, `settings`, caption `at` fields, and final scene `duration` from the raw narrated JSON. Keep the source `.json` (placeholder durations) and final `.narrated.json` both tracked.

## QA stills checklist

Render at least: hook, setup final, each rule’s key frame, trap intro quote, each trap ply (especially quiet move, sacrifice, check, mate), safe-answer quote, checklist, outro. Inspect every image. Common issues:
- Trap final board hidden by outro/caption — ensure the mate frame holds for 2–3s before scene end.
- Caption changes require re-narration; never edit only the narrated file.
- Check stamp/badge collisions with the headline or player bars.
- Ensure no duplicate Follow CTA in checklist and outro.
