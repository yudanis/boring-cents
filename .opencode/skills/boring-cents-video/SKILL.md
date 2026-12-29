---
name: Boring Cents Video
description: Create a high-retention Boring Cents vertical video end-to-end — chess Short, beginner chess tutorial, money-habits episode, or ranking race. Use whenever asked to make, script, narrate, render, thumbnail, package, or QA a Boring Cents / @boringcents video. Covers the hook-first script formula, chess single-ply animation rules, Kokoro narration and frame timing, QA stills, full render, audio check, thumbnail, and render-library entry. Git commit/push happens only when the user explicitly asks.
---

# Boring Cents Video

Produce a finished, upload-ready vertical video that holds attention from the first second.
Every video must pass the **validation gates** before it is called done.

## Non-negotiables

- **Format:** 1080×1920, 30 fps, H.264 + AAC. Target length: Shorts 45–80s, medium tutorial 2–4 min.
- **Voice:** Kokoro `af_bella`, speed `0.96`, en-us. Light tail/lead defaults from `scripts/narrate.mjs`.
- **Music:** `audio/viral-beat.mp3` at volume `0.14`.
- **Captions:** `phrase` mode, short spoken lines (roughly 6–14 words). Captions are the narration source.
- **Sound mix:** mean roughly −23 to −21 dB, peak roughly −4 to −3 dB.
- **One CTA only:** exactly one “Follow…” ask, at the end. Mid-video asks are curiosity/comment prompts, never “debate” wording.
- **Chess honesty:** every animated frame transition is **one legal ply** with its own notation badge. Never combine two moves into one transition. Same-FEN annotation changes are allowed.
- **Real-player credit:** when using a historical/real game, name both players, event/site, year, and source. For generic opening lessons use “White” / “Black” and don’t invent credit.

## Workflow

### 1. Pick the angle and write the hook first

Before writing the body, decide the **single promise** and the **most interesting moment**. Open on that moment (the checkmate, the sacrifice, the result, the trap), then rewind or explain. Do not open with “In this video…” or a slow setup.

- Short: hook → context in one breath → 2–3 beats → reveal/payoff → loop-friendly final board/line → comment prompt → single follow CTA.
- Medium tutorial: hook checkmate/trap → quick quote/callout with the 3-rule mental model → rule by rule with a real main line → trap warning → safe answer → checklist → comment prompt → single follow CTA.
- Keep the final board/result on screen during the payoff. End on the strongest image, not an empty card.

See `references/retention-and-packaging.md` for hook patterns, titles, and thumbnail rules.

### 2. Write the source script JSON

Create `src/data/<slug>.json` using the existing schema (`src/schema.ts`). Every scene needs `duration` (placeholder is fine before narration), `captions`, and a `visual`. Use `\n` only where the renderer expects it; keep copy clean and concrete.

Run typecheck after schema-visible changes:

```bash
export PATH="$HOME/.nvm/versions/node/v22.11.0/bin:$PATH"
npm run typecheck
```

### 3. Build chess scenes (if chess)

Use the `chess` visual with FEN positions and optional timed `frames`:

```json
{
  "type": "chess",
  "fen": "<final FEN>",
  "orientation": "white",
  "lastMove": {"from": "d4", "to": "f3"},
  "highlights": [{"square": "f3", "tone": "green", "kind": "fill"}],
  "arrows": [{"from": "c4", "to": "f7", "tone": "red", "width": 14}],
  "frames": [
    {
      "at": 0,
      "fen": "<FEN after ply>",
      "lastMove": {"from": "...", "to": "..."},
      "highlights": [],
      "arrows": [],
      "moveLabel": "3.Bc4",
      "stamp": "OPTIONAL STAMP"
    }
  ],
  "players": {"top": {"name": "Black"}, "bottom": {"name": "White"}},
  "moveTone": "gold",
  "stampTone": "red"
}
```

Rules:
- Generate FENs from a real game/board with `python-chess`; never hand-edit piece placement.
- Each consecutive frame must differ by exactly one legal ply (or be the same FEN with annotation changes only).
- Put `lastMove` on every ply so the tint and piece slide are obvious.
- Use `green`/HIGHLIGHT for the move just played, `red`/ring+arrow for threats/attacks, `gold` for secondary callouts.
- Use a non-chess scene (quote/checklist) as a separator whenever the next chess scene jumps to an unrelated position; this prevents pieces morphing across many plies.
- `ChessBoard` interpolates from `previousFen` and chess scenes stay opaque, so consecutive chess scenes need no fade. Do not “fix” flicker by adding fades.
- Save the lines in `src/data/<slug>.pgn` and validate with python-chess.

See `references/chess-short-playbook.md` for the full chess pipeline and timing convention.

### 4. Narrate

```bash
node scripts/narrate.mjs \
  --in src/data/<slug>.json \
  --out /private/var/folders/fz/fktymxyn5tldyy_mjr48nffr0000gn/T/opencode/<slug>-raw.narrated.json \
  --audio-dir public/audio/<slug> \
  --engine kokoro --voice af_bella --speed 0.96
```

Always narrate to a temp raw file first when the script has a custom timed builder; this preserves the raw `at` timestamps needed for the timing pass. WAVs must end up under `public/audio/<slug>/` and be referenced as `voiceover`.

### 5. Run the timing pass

If the script was authored with a builder (recommended for multi-frame chess), run its timed pass so each frame’s `at` matches its caption:

```bash
node <builder>.mjs src/data/<slug>.narrated.json /private/var/.../<slug>-raw.narrated.json
```

Frame timing convention:
- Frame 0 at `0`.
- Later frames at `max(0.5, caption.at - 0.08)` rounded to 2 decimals, clamped below the scene end.
- Check gaps: every gap should be ≥ ~0.9s so the viewer can see the move. Prefer 1.5–3.5s between plies.
- Builder must preserve `voiceover` paths from the narrated scene data.

If you changed any caption text, you MUST re-narrate and re-run the timing pass; old timings are invalid.

### 6. Validate before rendering

Run the chess validator on the final `.narrated.json`:

```bash
python3 .opencode/skills/boring-cents-video/scripts/validate_chess_script.py \
  src/data/<slug>.narrated.json \
  --pgn src/data/<slug>.pgn
```

It checks legal single-ply transitions, FEN consistency, frame `at` ordering, gaps, voiceover file existence, and total duration. Fix every failure before rendering.

### 7. Visual QA with stills

Render stills at every important beat — hook, each new chess position/stamp, quote scenes, checklist, outro:

```bash
node scripts/render.mjs --script src/data/<slug>.narrated.json --still <seconds> --out <png>
```

Open and inspect each image with the read tool. Check:
- Headlines fit and don’t collide with the board/captions.
- Captions are readable and not clipped.
- Chess pieces sit on the correct squares; last-move tint, arrows, rings, and stamps point at the right thing.
- Move badges match the position and notation.
- No empty board, duplicate CTA, or placeholder text.

Fix and re-run the affected steps (if captions changed: re-narrate → timing pass → validate → stills).

### 8. Full render and audio check

```bash
node scripts/render.mjs \
  --script src/data/<slug>.narrated.json \
  --out out/renders/<slug>.mp4
```

Then verify:

```bash
/opt/homebrew/bin/ffprobe -v error \
  -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,channels \
  -of json out/renders/<slug>.mp4

/opt/homebrew/bin/ffmpeg -hide_banner -i out/renders/<slug>.mp4 \
  -af volumedetect -vn -f null - 2>&1 | grep -E 'mean_volume|max_volume'
```

Expected: 1080×1920, 30/1 fps, h264 + aac stereo, duration matches script total, mean ≈ −22 dB, peak ≈ −3 to −4 dB.

### 9. Thumbnail, library entry, and (only when asked) commit/push

- Thumbnail: use the hook still, convert to JPG quality 2 at 1080×1920:
  ```bash
  /opt/homebrew/bin/ffmpeg -y -loglevel error -i <hook-still.png> -q:v 2 out/renders/<slug>.jpg
  ```
- Prepend an entry to `.data/renders.json` (git-ignored) with `fileName`, `title`, `description`, `tags`, `size`, `durationSec`, `thumbnailFileName`, `createdAt` (UTC ISO), `videoCheck: null`. Use the cleaned title without `#Shorts` in the title field, and include hashtags at the end of the description.
- **Do not auto-commit or auto-push.** Only run `git add` / `git commit` / `git push` when the user explicitly asks. Otherwise leave changes uncommitted and report the changed files.
- When asked to commit, include only tracked source files/audio: `src/data/<slug>*.json`, `src/data/<slug>.pgn`, `public/audio/<slug>/*.wav`. Do **not** commit `out/` or `.data/`.
- Final reply must include: title, ready-to-paste description, tags, asset paths, duration/size, audio levels, and the one thing the viewer is asked to do (comment prompt / follow CTA). Include the commit hash only if a commit was requested and made.

## References

- `references/chess-short-playbook.md` — chess FEN workflow, single-ply rules, timing, trap/main-line structure, fonts/stamps conventions.
- `references/retention-and-packaging.md` — hook patterns, titles, thumbnails, descriptions, CTA rules, tutorial structure.
- `scripts/validate_chess_script.py` — legal-ply, timing, and voiceover validator.

## Environment notes

- Node 22 via nvm: `export PATH="$HOME/.nvm/versions/node/v22.11.0/bin:$PATH"` (system Node is too old).
- `ffmpeg`/`ffprobe` at `/opt/homebrew/bin`.
- `python-chess` may be available via `PYTHONPATH=/private/var/folders/fz/fktymxyn5tldyy_mjr48nffr0000gn/T/opencode/chess_tcn`; otherwise `python3 -m pip install python-chess`.
- Do not expose `.data/settings.json` API keys.
