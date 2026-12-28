# Boring Cents — simple video studio

A simple local web app for creating short-form videos in any niche:

1. **Niche** — create a niche (name, audience, optional angle) and get ready-to-shoot **video ideas** for it. Built-in idea generator, **no AI key needed**; optional AI ideas if you connect a provider.
2. **Research** — optionally find videos with viral potential in that niche using the official YouTube Data API v3, plus books and quotes.
3. **Generate** — turn a niche idea (or a research pick) into a reusable **niche prompt**, title/hook ideas, and a complete scene-by-scene video story. Non-money niches use a clean generic template; money-habit niches keep the original 18-scene Boring Cents blueprint.
4. **Render** — one click turns the story into a voiced, captioned 1080×1920 MP4 (Kokoro neural voiceover + Remotion engine behind the scenes).

Everything runs on your computer. No accounts, no cloud build, no API key exposed to the browser.

---

## Start the app

```bash
npm install               # first time only
npm run setup:tts         # first time only — local Kokoro neural voice (already done on this machine)
npm run app               # → open http://localhost:3210
```

Use a different port if needed: `npm run app -- --port=3211`.

> **Node 18+ is required** (built and tested with Node 22.11). On this machine Node lives in nvm:
> `export PATH="$HOME/.nvm/versions/node/v22.11.0/bin:$PATH"`

### 1 · Niche tab

Create a niche by entering a **niche name** (e.g. `chess openings for beginners`), **who it is for**, and an optional **angle** (e.g. `simple rules and one deadly trap`). Niches are saved on this machine in `.data/niches.json` so you can switch between them anytime. Starter niche chips fill the form and create a niche in one click.

After creating or clicking a saved niche, the app generates **8 video idea cards** tailored to it. Each card has a title, opening hook, story format, angle, why it works, and two actions:

- **Use this idea →** — fills the Generate tab's idea, hook headline and story format, then refreshes the niche prompt and video plan.
- **Find inspiration** — jumps to Research and searches the niche query.

Buttons above the ideas: **New ideas ↻** (built-in idea refresh), **AI ideas ✦** (appears only when an AI key is connected, with automatic fallback to built-in ideas), and **See what works ↗** (runs Research for the niche). The active niche is shown in the Generate tab and is passed into the prompt, description and tags.

### 2 · Research tab

Use the source tabs at the top of the search form to research **YouTube videos**, **Books**, or **Online quotes** — and select as many sources as you like.

**Need a niche idea?** The curated suggestion chips under the search form show 10 ready-to-search niches/topics for the active source (money-habit video niches by default, plus book and quote topics when you switch tabs). Click any chip to fill the query and run the search in one click; use **Shuffle ↻** to cycle through more ideas. Suggestions load from `GET /api/suggestions` and need no API key.

**YouTube videos**
- Enter a niche keyword (default: `money habits for adults`), timeframe (default last 12 months), region, sort order, and minimum views (default 10K+).
- The app calls YouTube Data API v3 (`search.list` → `videos.list` → `channels.list`) and scores each video:
  **viral score** = 35% reach (log views) + 30% outlier (`views ÷ channel's average views`, with a 5K-view floor) + 20% engagement (`likes + comments ÷ views`, confidence-weighted under 5K views) + 15% recency. Videos under the minimum views are hidden; if nothing passes, the filter is relaxed and the page says so. On a thin result set the app also runs a broader keyword search (e.g. `money habits for adults` → `money habits`) and merges the results. Videos are ranked, and the page summarizes what winning titles do (numbers, questions, "vs", naming the viewer, short titles, hooks, length, recurring words).

**Books** (Open Library) and **Online quotes** (Wikiquote)
- Switch to the **Books** tab to search by title, author or topic (e.g. `atomic habits`, `money mindset`, `investing`). Results show title, author, year, subjects and cover, with an Open Library link. No API key is needed.
- Switch to the **Online quotes** tab to search topics, authors or phrases (e.g. `compound interest`, `saving money`, `Warren Buffett`). Results show quote/idea excerpts and their Wikiquote source page. No API key is needed.
- Book and quote searches use the same `rQuery` field; the form hides the YouTube-only filters while you're on those tabs.

**Multi-select inspiration**
- Every video, book and quote card has **Add to inspiration +** (turns into **Added ✓**). The selection bar below the search form lists everything you've picked across all three source tabs; remove one with **×** or clear everything.
- Click **Use N as inspiration →** to jump to Generate. The first selected source drives the original idea-field rewrite and topic preset, while all selected videos, books and quotes are included in the niche prompt:
  - `INSPIRED VIDEOS → AUTO-ADAPTED DIRECTION` — each reference video, its hook formula, title keywords, and a no-copying rule (generated titles are filtered so none exactly matches any selected video)
  - `INSPIRED BOOKS → ORIGINAL ANGLE` — title, author, year, themes, with instructions to turn principles into Boring Cents' own lesson without long excerpts or invented attribution
  - `INSPIRED QUOTES → ORIGINAL ANGLE` — quote/idea + Wikiquote source page, with paraphrase/short-quote/no-misattribution rules
- The selection persists in the browser, and the Generate view shows the selected sources as removable chips. Adding or removing sources automatically refreshes the niche prompt.

**Connect live YouTube data (free):**

1. Open [Google Cloud Console → YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and click **Enable**.
2. Go to **Credentials → Create credentials → API key**, copy the key.
3. In the app click **API key** (top right), paste the key, **Save key**.

Your key is stored only on this machine in `.data/settings.json` (git-ignored) and is only sent to Google from the local server. The UI only ever shows a masked hint.

- **Quota**: `search.list` costs 100 units, the detail calls 1 each — about 102 units per search, or ~204 when the broader follow-up search also runs. The free daily quota is 10,000 units (~45–95 runs depending on fallbacks) and resets at midnight Pacific Time. No billing account is needed.
- **Without a key** the Research tab shows a clearly-labelled **sample dataset** so you can try the whole workflow first. It is not live YouTube data.

### 3 · Generate tab

Fill in the idea (comes pre-filled from Research if you picked a video), pick a **story format** and optionally open **Story details** to customise the item, prices, stat, goal, takeaway, CTA and outro narration.

| Format | Angle |
| --- | --- |
| `Two-mindset story` | Broke mindset vs. wealthy mindset — same paycheck, different money habits. |
| `Mistake → Fix` | Name the everyday money mistake adults make, then show the simple fix. |
| `3-step system` | A repeatable framework for adults: save first, split your paycheck, automate the rest. |
| `Myth vs. Truth` | Bust a common money belief adults hold. |
| `Ranking race (bar chart)` | Light-theme animated bar-chart race: ranked colored bars with flags + values, large animated year counter, side commentary and bottom source/disclaimer. |

Default example: *"Why your paycheck disappears by Friday"* — a $12 takeaway lunch, a 66-day habit stat, save-first / three-jars / automate steps, and a `$120 weekend trip` goal. Every value is editable under **Story details**.

**Ranking race template:** pick **Ranking race (bar chart)** as the Story format and a **Ranking race** panel appears with the video title, CSV data, bars shown, optional value suffix, commentary lines (`YEAR: text`) and bottom disclaimer/source. CSV headers are `name,flag,color` followed by one column per year — for example `name,flag,color,1950,1981,2026`; `flag` accepts a 2-letter code (`US` → 🇺🇸), an emoji or an image URL. The included chess-grandmasters 1950–2026 dataset is illustrative sample data (matching the 1981 snapshot from the reference style); replace it with your own sourced figures. The generated video is a single light-theme scene (no dark watermark/progress bar): bold title at top, ranked colored bars with flags and values, animated year, side commentary and disclaimer. **Ranking race uses a viral-style background beat instead of voiceover** — the built-in track is `public/audio/viral-beat.mp3` (128 BPM, 15 s seamless loop, generated royalty-free for this project) looped over the scene; the **Duration (seconds)** field (default 32, range 10–120) controls the video length; Kokoro narration is skipped and the side commentary text carries the story. The voice/pace selectors are hidden for this template. Renders vertically at 1080×1920 with H.264 + AAC.

**User-friendly Generate form for Ranking race:** when **Ranking race (bar chart)** is selected, the generic **Video idea / Hook headline / Story details / Research inspiration / Beyond YouTube** fields are hidden so the form only shows the ranking template: title → data CSV → duration/bars/unit → commentary → disclaimer, with the **World Bank data fetcher collapsed at the bottom** (`Get data automatically`, closed by default) so it doesn't dominate or suggest GDP data is related to non-economic topics like chess. A note explains World Bank only covers economic/demographic data. If an older saved brief left the title/CSV blank, the default sample is restored. Changing the title to mention GDP per capita, population, inflation, savings, debt, remittances, FDI or stock-market cap auto-selects the matching World Bank indicator.

**Get data automatically (World Bank):** open the collapsed World Bank section inside the Ranking race panel and it fetches real data with no API key, filling the title, CSV, commentary and source/disclaimer in one click. Choose an indicator (GDP current US$ in billions, GDP per capita, population, inflation, gross savings, government debt, personal remittances, FDI inflows, stock-market capitalization — or enter a custom World Bank indicator code), a country group preset (Top 10 economies, G7, BRICS, Asia, ASEAN, Europe — or type ISO3 codes), From/To years and how many year columns to sample (5–12). The backend endpoint is `POST /api/ranking/worldbank`; it calls `api.worldbank.org`, carries forward the nearest known value for gap years, scales big dollar series to billions, and derives auto commentary naming the leader at milestone years. For example, fetching GDP for the Top 10 economies 1990–2024 fills 10 countries × 8 year columns automatically. All fields remain editable after fetching.

**Topic ideas + custom topics:** the chip row above the World Bank section includes one-click datasets such as GDP, population, inflation, savings, remittances, FDI, stock-market capitalization, and **Olympic gold medals (Summer Games / Summer + Winter)**. Clicking a chip fetches the data and fills the title, CSV, commentary, unit and disclaimer. The custom box also accepts free-text topics; World Bank topics are matched against its indicator catalogue, while `olympic gold medals`, `winter olympic gold medals` and `all-time olympic gold medals` use the Olympic fetcher. World Bank covers economic/demographic data only; for chess, sports other than the built-in Olympics source, or company stats, paste your own CSV.

**Olympic gold-medal data:** `POST /api/ranking/topic` with `{"id":"olympic-gold-summer"}` or `{"id":"olympic-gold-all"}` builds a cumulative gold-medal race from per-Games medal tables. The source is Wikipedia's Olympic medal tables (CC BY-SA 4.0), compiled as JSON by `map-news.com/world-olympic-medals`; the app caches it in `.data/olympic-medals.json` for 7 days so it still works offline. Historical teams such as the Soviet Union and East Germany are shown separately (no modern flag), matching how the IOC lists them. Attribution is included in the generated disclaimer.

**Topic presets:** the story details adapt to the idea automatically. Ideas about buying a car (e.g. *"How poor vs rich people buy a car"*) switch to a dedicated car-buying blueprint — monthly payment vs. total price, the 20/4/10 rule, a used-car fund, the real cost of depreciation/interest/insurance, and a `Buy the car, not the payment` takeaway. Motivation / discipline ideas (e.g. *"Never Give Up... #motivation"*) switch to a **Motivation → money discipline** blueprint — 18 scenes on making the first move tiny, automating, protecting the streak, never missing twice, and compounding a daily saving habit into a goal. Habit ideas (e.g. *"Atomic Habits"*, *"small habits"*, *"habit loop"*) switch to a **Habits → automatic money systems** blueprint (cue → routine → reward, make it obvious, two minutes beats zero, habit stacking, environment design, goals vs. systems). Mindset ideas (e.g. *"Which one are u? #mindset #money #motivation"*) switch to a **Money mindset → identity & beliefs** blueprint (which money mindset are you?, scarcity vs. abundance, watch your money words, catch/rewrite/prove the money script, who you were vs. who you are becoming) with its own $10/day → $1,000 example. Picking a research video applies its topic preset; the daily habit amount, goal, months, takeaway and other inputs are editable under **Story details** — the plan and prompt use your edited values. Other ideas use the general money-habit blueprint, whose opening headline and narration follow your idea text. When the first selected inspiration changes, the idea field, story preset, niche prompt, and video plan are all refreshed together; adding extra sources on top of the same primary source refreshes the niche prompt (and keeps the plan aligned with the primary idea).

**Personal inspiration (books, articles, podcasts, your own stories):** in the Generate form, the **Beyond YouTube** block lets you add a source type, title, author/creator and the key idea, short quote or personal story. It needs no API key. As you type, the niche prompt refreshes automatically and gains a **`PERSONAL INSPIRATION → ORIGINAL ANGLE`** section with your source, the idea, and rules to turn it into Boring Cents' own lesson without copying long passages, inventing quotes, or reusing another creator's script. You can use it on its own or alongside a YouTube inspired video; both appear in the prompt. Sources are saved locally in the browser (and with the generated plan in `.data/last-generated.json`).

You get:

- A copy-pasteable **niche prompt** for Boring Cents (brand, audience, script rules, story beats, research signals when available).
- **5 title ideas** (click to copy), opening hooks, a ready **YouTube description**, and **tags** with one-click copy buttons.
- An 18-scene **video plan** — every scene shows its headline, visual type and word-for-word narration, ready to render.

### 4 · Render tab

Pick a Kokoro voice (`Bella`, `Heart`, `Sarah`, `Michael`, `Fenrir`, `George`, `Emma`) and pace, then click **Render video**. Defaults are tuned for retention: **Bella — bright, energetic female (US)** at **Lively 1.05×**. Progress is shown live with logs; renders take roughly 1–2 minutes.

Voice delivery is polished automatically: each clip gets presence EQ, gentle compression and a limiter, scene lead/tail silence is kept tight, and short scenes cut faster so there's no dead air. The stories are written retention-first: a pattern-interrupt hook in the first 3 words, an open curiosity loop, a midpoint re-hook, forward pulls at scene ends, a callback before the CTA, and speed bumps in the pacing. Disable voice polish with `node scripts/narrate.mjs --no-enhance`.

Behind the scenes the server:

1. Writes your generated story to `.data/jobs/<id>/episode.json`.
2. Runs `scripts/narrate.mjs --engine kokoro` → WAVs go to `public/audio/web/<id>/`, scenes are retimed from the real audio lengths.
3. Runs `scripts/render.mjs` (Remotion) → final MP4 in `out/renders/<slug>-<id>.mp4`, then removes the temporary WAV folder.
4. Renders a **thumbnail JPG** — a clean still of the hook scene (no karaoke captions) saved next to the MP4 as `out/renders/<slug>-<id>.jpg`, with an ffmpeg frame grab as fallback.
5. Adds the video to **Recent renders** (with its thumbnail) and streams it with HTTP range support.

When the render finishes, the **Upload kit** under the video shows the thumbnail with **Download JPG**, plus the video title, description, and tags with one-click copy buttons. The same description and tags are always available in the Generate tab under **YouTube description**.

Only one render runs at a time. If Kokoro is missing, the Render tab tells you to run `npm run setup:tts` once.

### Viral potential checks (built-in + optional AI)

The app checks attention/viral potential at each step:

1. **Inspiration — Research:** YouTube cards keep their viral score and now also show a **Hook potential** score; Books and Quotes show hook potential too. It looks for questions, numbers/prices, contrast/tension, curiosity and direct viewer address.
2. **Video plan — Generate:** an **Attention scorecard** scores each plan out of 100 (grade A+ to D) across 7 checks — Hook · first 3 seconds, Curiosity & open loops, Pacing & length, Visual variety, Concrete numbers & specifics, Speaks to the viewer, and Payoff & Subscribe CTA — with a specific fix for every weak metric.
3. **Rendered video — Render:** after the MP4 finishes, a **Viral potential check** scores the actual rendered timeline (duration & speech pace, scene timing / dead air, hook, specifics, visual variety, viewer address, payoff & CTA). The score is also saved with each recent render.

**Optional AI review:** open **API key** (top right) → **AI review key**, choose **OpenAI**, **Google Gemini**, or **OpenRouter**, paste a key and save. AI review buttons then appear in Research (inspiration), the Generate attention card (plan), and the Render result (video); they send the selected sources / plan / rendered-video script + timing + built-in metrics to the AI and return a score, verdict, strengths, risks, fixes and title ideas. Models default to `gpt-4o-mini` (OpenAI / OpenRouter) or `gemini-2.5-flash` (Gemini) and can be overridden with `OPENAI_MODEL`, `OPENROUTER_MODEL`, `GEMINI_MODEL`. The AI key is stored only in `.data/settings.json`; AI review is optional and may incur provider token costs. Built-in checks always run free and local. These scores are heuristics — no tool can guarantee virality.

### Local data & files

| What | Where |
| --- | --- |
| App server + APIs | `app/server.mjs`, `app/niches.mjs`, `app/research.mjs`, `app/generator.mjs` |
| Browser app (vanilla HTML/CSS/JS, no build step) | `app/public/` |
| Saved API key, niches, latest research/generated plan, render metadata | `.data/` (git-ignored) |
| Finished MP4s + thumbnails | `out/renders/` (`.mp4` and matching `.jpg`) |
| Temporary render jobs / WAVs | `.data/jobs/<id>/` and `public/audio/web/<id>/` (WAVs auto-deleted after render) |
| Boring Cents branded sample render (legacy kids/parents example) | `out/daily-motive-sample.mp4` |

The app is local-only by default (`127.0.0.1`). Set `HOST=0.0.0.0` or `PORT` in the environment if you really need to change that.

---

## Deploy with Docker (VPS)

The repo includes a self-contained Docker image (`Dockerfile`) and Compose stack (`docker-compose.yml` with an optional Caddy HTTPS proxy).

**What's in the image:** Node 22, Python 3 + Kokoro TTS (venv + model baked in), ffmpeg, Remotion's Linux Chrome Headless Shell, and all npm dependencies. Build takes a few minutes and downloads ~1 GB (the image is ~1.9 GB).

**Quick start on any Linux VPS (4 GB RAM minimum, 8 GB comfortable):**

```bash
git clone https://github.com/yudanis/boring-cents.git
cd boring-cents
cp .env.example .env                 # optional: change APP_PORT or DOMAIN
docker compose up -d --build         # → http://localhost:3210
docker compose logs -f app           # follow startup / render logs
```

Open `http://SERVER_IP:3210` if you set `APP_BIND=0.0.0.0` in `.env`; by default the app port is bound to `127.0.0.1` only.

**HTTPS with Caddy (optional profile):**

1. Point a domain's DNS `A`/`AAAA` record at the server.
2. In `.env` set `DOMAIN=studio.example.com` (leave `APP_BIND=127.0.0.1`).
3. Open ports 80 and 443 on the firewall, then run:

```bash
docker compose --profile proxy up -d --build
```

Caddy automatically obtains and renews a Let's Encrypt certificate and proxies to the app over the Compose network. With `DOMAIN` empty and the proxy profile enabled, it serves plain HTTP on port 80.

**Persistence and updates:**

- `app-data` volume → `.data/` (API key/settings, cached research, last generated plan, jobs metadata)
- `app-renders` volume → `out/renders/` (finished MP4s + thumbnail JPGs)
- `caddy-data` / `caddy-config` volumes → TLS certificates and Caddy config
- Update after pulling new code: `git pull && docker compose up -d --build`
- Reset all app data: `docker compose down -v` (deletes volumes — API key and renders included)

**Important before exposing it publicly:** the app currently has **no user accounts or billing**, one shared API key, and one global render queue. Run it on a private network / behind a VPN or IP allowlist, or add authentication and per-user storage first — the Compose proxy serves whatever the app exposes to anyone who can reach it.

---

## Under the hood — Remotion engine & JSON reference

The rest of this README documents the rendering engine and JSON format that the app builds on. You can still edit episodes by hand or open the full Remotion Studio.

A code-driven video maker for **9:16 dark-theme kinetic infographic stories** — animated SVG icons, bold top headline, spotlight glow, single-word captions, persistent **Boring Cents** watermark, host outro card and end splash. Everything on screen is driven by one editable JSON file.

| Deliverable | Where |
| --- | --- |
| Rendered sample (1080×1920, 30 fps, 66.5 s, narrated, Boring Cents branded) | `out/daily-motive-sample.mp4` |
| Editable English example script | `src/data/episode.json` |
| Same script with generated narration + timings | `src/data/episode.narrated.json` |
| Generated narration WAVs | `public/audio/scene-01.wav` … `scene-18.wav` |
| Niche research & strategy | [`research/niche-research.md`](research/niche-research.md) |
| Reference-video analysis artifacts | `research/frames/`, `research/sheet_1.jpg` … `sheet_5.jpg`, `research/audio/audio.wav` |

> The reference `Download.mp4` could not be ingested as a direct video input, so it was analysed from its metadata plus 45 extracted frames (contact sheets in `research/`). The finished sample mirrors its structure and visual language with an original, USD-localised English story.

---

## Quick start

Requirements: **Node 18+** (built and tested with Node 22.11) and npm. Narration defaults to **Kokoro-82M** — a local, human-like neural text-to-speech model (one-time `npm run setup:tts`: creates a Python venv and downloads a ~340 MB model; macOS/Linux). macOS's built-in `say` is kept as a robotic-sounding fallback (`--engine say`).

```bash
npm install
npm run setup:tts         # one-time: local Kokoro neural TTS + model download (already done on this machine)

npm run studio            # live preview with voiceover on http://localhost:3100
npm run typecheck         # TypeScript check
npm run narrate           # generate neural voiceover + retime scenes -> src/data/episode.narrated.json
npm run render:narrated   # full 1080x1920 MP4 -> out/episode-narrated.mp4
npm run render:example    # render the silent source script -> out/episode.mp4
```

On this machine Node was installed via nvm, so commands were run with:

```bash
export PATH="$HOME/.nvm/versions/node/v22.11.0/bin:$PATH"
```

The helper scripts launch the local Remotion CLI through `process.execPath`, so `npm run render` works with whichever Node runs the script — no global `npx` needed.

### Commands

| Command | What it does |
| --- | --- |
| `npm run app` | Starts the simple Boring Cents studio → http://localhost:3210 (Niche → Research → Generate → Render). |
| `npm run studio` | Opens the full Remotion Studio on port 3100 with `src/data/episode.narrated.json` (audio + retimed scenes) when it exists; falls back to the source script. Flags: `npm run studio -- --port=3200`. |
| `npm run studio:source` | Opens Studio with the silent source `src/data/episode.json`. |
| `npm run setup:tts` | One-time setup for local Kokoro neural TTS (`.venv-tts/` + `models/kokoro/`). |
| `npm run narrate` | `node scripts/narrate.mjs` — voices every scene (Kokoro neural voice by default, `say` as fallback), writes `public/audio/scene-XX.wav`, retimes the episode into `src/data/episode.narrated.json`. |
| `npm run render` | `node scripts/render.mjs` — render `src/data/episode.json` to `out/episode.mp4` by default. |
| `npm run render:example` | Render the silent source script to `out/episode.mp4`. |
| `npm run render:narrated` | Render `src/data/episode.narrated.json` to `out/episode-narrated.mp4`. |
| `npm run still` | Render a PNG still (`out/thumbnail.png`, 3 s in). |
| `npm run typecheck` | `tsc --noEmit`. |

`scripts/render.mjs` flags:

```bash
node scripts/render.mjs --script src/data/episode.narrated.json --out out/my-video.mp4
node scripts/render.mjs --script src/data/episode.narrated.json --out out/still.png --still 35.0
node scripts/render.mjs --scale 0.5 --concurrency 4          # quick half-res preview
node scripts/render.mjs --still 12.5 --scale 0.5             # half-res PNG at 12.5 s
node scripts/render.mjs --frames 0-90 --out out/clip.mp4     # partial render
```

Other flags: `--crf`, `--quality` (JPEG frame quality), `--concurrency`. `--still` takes **seconds** (converted to a frame number with the script's fps).

`scripts/narrate.mjs` flags:

```bash
node scripts/narrate.mjs --in src/data/episode.json --out src/data/episode.narrated.json
node scripts/narrate.mjs --engine kokoro --voice af_bella --speed 1.05  # neural voice (default engine + recommended voice)
node scripts/narrate.mjs --engine kokoro --voice am_michael --speed 1.05
node scripts/narrate.mjs --engine kokoro --no-enhance                    # skip EQ/compression/limiter
node scripts/narrate.mjs --engine say --voice Daniel --rate 170         # macOS `say` fallback
node scripts/narrate.mjs --lead 0.25 --tail 0.55 --audio-dir public/audio
```

Kokoro voices include `af_bella` (default, bright energetic female), `af_heart` (warm female), `af_sarah`, `af_nicole`, `am_michael`, `am_fenrir`, `am_adam`, `bm_george`, `bf_emma`. List them all with `.venv-tts/bin/python scripts/tts_kokoro.py --list-voices`. Kokoro runs locally on CPU/ONNX (no API key, no per-word cost, Apache-2.0 model); the batch of 18 clips synthesises in roughly 15 seconds on an Apple M1 Pro. `narrate.mjs` then applies ffmpeg voice polish (high-pass, 3.2 kHz presence EQ, compression, limiter) to every clip unless `--no-enhance` is passed.

---

## How it works

```
src/
  index.ts                 registers fonts + Remotion root
  Root.tsx                 <Composition id="Episode">, computes duration/fps/size from the script
  Episode.tsx              backdrop, progress bar, watermark, per-scene <Sequence>, splash
  schema.ts                Zod schemas, defaults, types for the episode JSON
  data/
    episode.json           example script (18 scenes, ~95 s designed pacing)
    episode.narrated.json  generated: narration durations + caption `at` times + voiceover paths
  lib/
    theme.ts               palette, fonts, tone helpers, click gradients
    anim.ts                easing, spring helpers, deterministic randoms
    timing.ts              shared frame math used by Root and Episode
    captions.ts            caption normalisation + timing (even or explicit `at`)
  components/
    Background.tsx         charcoal gradient, drifting dust, film grain, vignette
    Headline.tsx           kicker + spring-animated headline with tone colour
    KineticCaptions.tsx    bottom captions: word-by-word pop or phrase karaoke
    Watermark.tsx          bottom "Boring Cents" mark (gold ¢ coin + handle), top progress bar
    Splash.tsx             full-screen end-card splash with gold ¢ accent (last ~1.4 s)
    Icon.tsx               glossy metallic SVG icon set (24 icons, per-instance gradients)
  visuals/                 14 animated infographic types + VisualRenderer switch
app/
  server.mjs               local web server + JSON API (research, generate, render jobs, streaming)
  research.mjs             YouTube Data API v3 research + viral scoring (or labelled sample data)
  generator.mjs            template-based niche prompt + 18-scene episode generator
  public/                  browser app: index.html, styles.css, app.js, fonts/
scripts/
  studio.mjs               CLI wrapper that opens Studio with a chosen episode JSON (voiceover included)
  render.mjs               CLI wrapper around the Remotion renderer / still renderer
  narrate.mjs              narration pipeline: Kokoro neural TTS (or `say` fallback) + automatic retiming
  tts_kokoro.py            Kokoro-82M ONNX batch worker (text normalisation, WAV export)
  setup-tts.sh             one-time TTS setup: .venv-tts/ + models/kokoro/
.venv-tts/                 Python environment with kokoro-onnx (created by setup-tts.sh, not committed)
models/kokoro/             kokoro-v1.0.onnx + voices-v1.0.bin (~340 MB, created by setup-tts.sh)
public/audio/              generated narration WAV files (staticFile root, 24 kHz mono)
research/                  niche research, reference frames, contact sheets
out/                       renders (sample MP4, stills)
```

### Layout (1080×1920)

- **Top progress bar** — 6 px, tone-coloured, fills across the whole episode.
- **Headline** — kicker at ~100 px from top, headline 52–80 px auto-sized by length.
- **Stage** — `left/right 24`, `top 392`, `height 1010`; every visual is centred in this box.
- **Note** — optional fine-print disclaimer around y = 1396.
- **Caption zone** — single-word mode at y ≈ 1544; phrase mode occupies y ≈ 1480–1670.
- **Watermark** — "Boring Cents" with the gold ¢ coin and `@boringcents` handle at the bottom (`showLiveOverlay`; configurable via `watermark` / `watermarkHandle`).
- **Splash** — covers everything for the final `splashSeconds` of an `outro` scene (captions hide, watermark is covered); theme-aware radial background with gold accent.

Scene transitions are short 7–8 frame fades (in + out) inside each `<Sequence>`; the backdrop, progress bar and watermark persist underneath.

---

## Writing an episode JSON

Top-level shape (validated by Zod in `src/schema.ts`):

```jsonc
{
  "meta": {
    "title": "Episode title",
    "host": { "handle": "@yourhandle", "displayName": "Your Name", "avatar": "host.jpg" },
    "topics": ["Money Habits", "Parenting"]
  },
  "settings": {
    "fps": 30,
    "width": 1080,
    "height": 1920,
    "captionMode": "word",          // "word" | "phrase"
    "showLiveOverlay": true,
    "watermark": "TikTok Live",
    "watermarkHandle": "@yourhandle", // defaults to meta.host.handle
    "showProgress": true,
    "splashSeconds": 1.4,
    "music": { "src": "music.mp3", "volume": 0.18 },  // optional, loops
    "voiceoverEngine": "kokoro",    // "kokoro" (neural, default) | "say" (macOS fallback) | "auto"
    "kokoroVoice": "af_bella",      // af_bella (default, bright/energetic), af_heart, am_michael, am_fenrir, bm_george, …
    "kokoroSpeed": 1.05,            // 1.0 natural, 1.05–1.15 livelier
    "kokoroLang": "en-us",
    "narrator": "Samantha",         // macOS `say` fallback voice
    "narratorRate": 180
  },
  "scenes": [
    {
      "duration": 4.8,              // seconds; replaced by narration length when you run `npm run narrate`
      "kicker": "THE $12 LESSON",   // optional
      "headline": "Poor parents vs. rich parents",
      "accent": "white",            // white | green | red | gold | blue
      "glow": "green",              // optional background spotlight tone
      "note": "Optional fine print / source / disclaimer",
      "visual": { "type": "icon", "icon": "wallet", "label": "Same income. Very different kids." },
      "captions": ["Poor", "parents.", "Rich", "parents."],
      "voiceover": "audio/scene-01.wav" // optional; added by `npm run narrate`
    }
  ]
}
```

- **Tones**: `white`, `green`, `red`, `gold`, `blue` (palette in `src/lib/theme.ts`). `accent` colours the headline and progress bar; `glow` colours the spotlight (defaults to accent, or green when accent is white).
- **Captions**: an array of strings (shown evenly across the scene) **or** objects `{ "text": "...", "at": 1.25 }` where `at` is seconds from the scene start. If every caption in a scene has `at`, those times are used; otherwise the whole list is spaced evenly.
  - `captionMode: "word"` — one caption chunk pops in at a time (reference style). Use single words or 2–3 word chunks with punctuation, e.g. `["Save", "$25,", "and", "Dad", "adds", "a", "$5", "bonus."]`.
  - `captionMode: "phrase"` — each caption is a full phrase; words light up karaoke-style across its slot.
- **Media paths** (`voiceover`, `music.src`, `avatar`, outro `avatar`) are resolved with Remotion's `staticFile()` → put files in `public/`. `http(s)://` URLs are also accepted.
- **Readable text**: captions are also the narration script in the example workflow — `scripts/narrate.mjs` joins a scene's captions with spaces and speaks them.
- **Duration** is derived automatically: `Root.tsx` sums `Math.round(duration × fps)` per scene, so changing the JSON updates the composition length in Studio and on render.

### Visual types

Every scene has exactly one `visual` object, selected by `type`.

| `type` | Purpose | Fields (defaults in **bold**) |
| --- | --- | --- |
| `icon` | Hero glossy icon in a spotlight | `icon` **"sparkles"**, `label?`, `tag?: {text, tone}`, `badge?` (e.g. `"x1"`), `glow?`, `size` **380** (120–620), `tilt` **0** (−20…20) |
| `receipt` | Glassy expense receipt with staggered rows | `title` **"EXPENSES"**, `rows: [{label, value, tone **"red"**}]`, `total: {label **"Total"**, value, tone **"red"**}` |
| `bars` | Animated metallic bar chart | `label?`, `prefix?` (axis caption), `bars: [{label, value, tone?}]`, `highlight` **"last"** (`"last" \| "none" \| index`), `accent` **"green"** |
| `checklist` | Stacked tick-off cards | `header?`, `items: [{text, tone **"green"**}]` |
| `jars` | 1–4 glass jars that fill with coins | `header?`, `jars: [{label, tone **"green"**, fill **0.55**}]` (max 4) |
| `jar` | One savings jar + bonus tag + optional goal | `label?`, `amountText`, `fill` **0.75** (0–1), `tone` **"green"**, `bonus?: {text, tone}`, `goal?: {icon, label, note?}` |
| `balance` | Tipping balance scale | `left: {value, label, tone **"white"**}`, `right: {value, label, tone **"red"**}`, `tilt` **0.85** (−1 left heavy … 1 right heavy) |
| `compare` | Two comparison cards + optional bottom icon | `left/right: {title, icon **"coin"**, text: string \| string[], tone}` (left **"red"**, right **"green"**), `bottomIcon?` |
| `choice` | Quiz options; correct answer lights up | `options: [{key, text, tone?, correct **false**}]` (1–4), `revealDelay` **1.0** s |
| `progress` | Progress bar + optional week strip | `label`, `value` (0–1), `valueLabel`, `tone` **"green"**, `days?: [{label, active **false**}]` |
| `quote` | Big statement / dialogue lines | `lines: [{text, tone **"white"**, size?}]`, `sub?` |
| `stat` | Count-up statistic | `value` (number), `prefix` **""**, `suffix` **""**, `decimals` **0**, `label`, `sub?`, `tone` **"green"** |
| `items` | Grid of small icon cards | `columns` **4** (2–4), `items: [{icon **"sparkles"**, label?, value?, tone **"green"**}]` (1–8) |
| `outro` | Host card: avatar, handle, waveform, topics, Follow | `handle?`, `topics?`, `followText` **"Follow"**, `avatar?` (falls back to `meta.host` / `meta.topics`; initial letter if no avatar image) |

Available icons (`icon: "..."`): `bus, cup, bike, bank, car, shirt, jar, house, gamepad, clock, wallet, cap, trophy, heart, coin, user, phone, gift, sparkles, chart, book, target, shield, flame`. All are hand-drawn SVG on a 120×120 grid with metallic/coloured gradients and drop shadows (`src/components/Icon.tsx`).

### Example: minimal episode

```json
{
  "meta": {"title": "Mini demo", "host": {"handle": "@you"}},
  "scenes": [
    {
      "duration": 3,
      "kicker": "MONEY HABITS",
      "headline": "Three jars beat one piggy bank",
      "accent": "white",
      "visual": {
        "type": "jars",
        "header": "Every dollar gets a job",
        "jars": [
          {"label": "Spend", "tone": "gold", "fill": 0.35},
          {"label": "Save", "tone": "green", "fill": 0.58},
          {"label": "Give", "tone": "blue", "fill": 0.2}
        ]
      },
      "captions": ["Spend.", "Save.", "Give."]
    },
    {
      "duration": 4,
      "headline": "",
      "accent": "green",
      "visual": {"type": "outro", "followText": "Follow for more"},
      "captions": ["Follow", "for", "more."]
    }
  ]
}
```

---

## The sample episode

`src/data/episode.json` — **"Poor Parents vs Rich Parents — the $12 Slime Lesson"**: an English, USD-localised adaptation of the reference story structure.

| # | Start (narrated) | Visual | Story beat |
| --- | --- | --- | --- |
| 1 | 0.0 s | `icon` wallet | Hook: poor parents vs rich parents, same income, different kids |
| 2 | 4.5 s | `icon` cup + $12 tag | It starts with a $12 slime |
| 3 | 7.5 s | `receipt` | The $18 checkout (slime $12 + snacks $2 + game top-up $4) |
| 4 | 10.4 s | `quote` | "Just tap your card, Dad. It's only $120." |
| 5 | 13.4 s | `bars` | University of Cambridge: money habits form by age 7 |
| 6 | 17.8 s | `progress` | At 16: first job / first paycheck, Mon–Fri strip |
| 7 | 21.2 s | `checklist` | Same scenario: bus route, six-year-old, $12 slime — different script |
| 8 | 26.8 s | `compare` | Step 1: chores are free; paid jobs (car wash $3, fold laundry $1.50) |
| 9 | 30.0 s | `jars` | Step 2: Spend / Save / Give jars |
| 10 | 33.5 s | `jar` | Step 3: $25 saved + $5 dad bonus, goal = $120 bike |
| 11 | 37.8 s | `quote` | Back at the store: "You can have it — with your own money." |
| 12 | 40.8 s | `items` | $12 = 4 car washes — earned, not granted |
| 13 | 44.7 s | `balance` | $12 spent at 6 vs $12,000 saved by 25 (illustrative, disclaimer note) |
| 14 | 48.3 s | `jar` | Three months later: $120 goal reached, bought by them |
| 15 | 51.7 s | `compare` | Poor parents give money; rich parents teach earning (+ slime icon) |
| 16 | 55.2 s | `choice` | Quiz: which pattern shows up more often? B revealed as correct |
| 17 | 58.2 s | `quote` | Takeaway: "Give less. Teach more." |
| 18 | 61.2 s | `outro` | Host card, waveform, topic pills, Follow button, then end splash |

The narrated version is **66.2 s** at 1080×1920 / 30 fps / H.264 + AAC, voiced by Kokoro (`af_heart`). Without narration the source script keeps its designed 95 s pacing.

### Narration pipeline (`scripts/narrate.mjs` + `scripts/tts_kokoro.py`)

1. Reads the source JSON (`episode.json`), joins each scene's captions into a sentence and synthesises it with **Kokoro-82M** (local ONNX neural TTS, Apache-2.0): default voice `af_bella`, speed `1.05`, 24 kHz mono WAV → `public/audio/scene-XX.wav`. `tts_kokoro.py` normalises written currency into spoken form first (`$12` → "12 dollar(s)") so the phonemiser doesn't read "dollar twelve"; numbers, `%` and pauses are handled by Kokoro. Each clip is then polished with ffmpeg (presence EQ, compression, limiter) unless `--no-enhance` is passed. If Kokoro is not installed (or `--engine say` is passed), the script falls back to macOS `say`.
2. Parses the WAV header for the exact audio duration.
3. Sets `scene.duration = max(3.0, lead (0.22 s) + audio + tail (0.5 s))`. For the `outro` it reserves extra hold before the end splash: `lead + audio + 0.75 s + splashSeconds`.
4. Estimates each caption's `at` time by distributing token weights (rough spoken length: expanded `$12` → "12 dollars", letter counts, pauses for `.`, `,`) across the audio duration. The result is good enough to keep single-word captions in step; for frame-perfect lip-sync, supply your own `at` values.
5. Writes `src/data/episode.narrated.json` with `voiceover: "audio/scene-XX.wav"` on every narrated scene.

Re-run `npm run narrate` after changing any caption text. Pick a voice with `--voice` / `settings.kokoroVoice` (e.g. `af_bella`, `af_heart`, `af_sarah`, `am_michael`, `am_fenrir`, `bm_george`) and pace with `--speed`. For fully custom or premium voices (ElevenLabs, OpenAI, Azure, your own recording), put WAV/MP3 files in `public/audio/`, set `voiceover` on each scene, and set caption `at` times yourself — the renderer has no TTS or platform dependency.

Optional background music: drop an audio file into `public/` and add `"music": {"src": "music.mp3", "volume": 0.18}` to `settings`. It loops for the whole episode.

---

## Customising the look

- **Colours** — `src/lib/theme.ts`: `COLORS` (headline/accents), `TONE_RGB` (glows), `BG`, `TEXT`, `fillGradient` / `COIN_STRIPES` for jars.
- **Fonts** — `@fontsource-variable/plus-jakarta-sans` (headlines + UI) and `@fontsource-variable/inter` (captions), imported in `src/index.ts`. Swap the packages or edit `FONT` / `CAPTION_FONT` in `theme.ts`.
- **Canvas & fps** — `settings.width`, `settings.height`, `settings.fps` in the JSON; layout coordinates are tuned for 1080×1920.
- **Overlay** — `showLiveOverlay`, `watermark`, `watermarkHandle`; turn the overlay off and the video is clean apart from the outro. `showProgress` toggles the top bar. `splashSeconds: 0` disables the end splash.
- **New visual type** — add a Zod object to the discriminated union in `src/schema.ts`, create `src/visuals/YourVisual.tsx` following the existing pattern (`useCurrentFrame` + `springIn`/`easeOut` helpers), and add a `case` in `src/visuals/index.tsx`. The TypeScript exhaustiveness check will remind you.
- **Timing** — all animations are frame-based via Remotion's `useCurrentFrame()`; durations live only in the JSON.

---

## Troubleshooting

### No sound in Remotion Studio?

- **The source script is silent by design.** `src/data/episode.json` has no `voiceover` or `music` fields — narration lives in the generated `src/data/episode.narrated.json` (with WAVs in `public/audio/`). `npm run studio` now loads the narrated script automatically; open the **Props** panel in Studio and confirm the scenes show `voiceover: "audio/scene-XX.wav"`. If you launched Studio directly with `npx remotion studio`, it used the silent defaults — stop it and run `npm run studio` instead.
- **Check the player mute control.** Browsers block autoplay audio, so Studio can start muted. Click the speaker icon in the Studio player controls (or the canvas) to unmute, and check the volume slider / system output.
- **Re-run `npm run narrate`** after editing captions so the audio files and timings exist, then restart Studio.
- **To check a rendered file:** `ffprobe -v error -show_entries stream=codec_type,codec_name -of default=nw=1 out/daily-motive-sample.mp4` should list both `video` (h264) and `audio` (aac).
- To preview the silent source on purpose: `npm run studio:source`.

---

### The voice sounds like a robot

- The earlier narration used macOS `say` (very robotic). The pipeline now defaults to **Kokoro-82M neural TTS** (`af_bella` at speed `1.05`, with EQ/compression/limiter voice polish). When `npm run narrate` starts it prints `Engine: Kokoro (…) · voice af_bella · speed 1.05` and `Voice polish: …`.
- If you still hear the old voice, re-run `npm run narrate`, make sure the output lists `Kokoro`, then restart Studio (`Ctrl+C`, `npm run studio`) and hard-refresh the browser tab (Studio caches audio in IndexedDB).
- If it falls back to `say`: `.venv-tts/` or `models/kokoro/` is missing — run `npm run setup:tts`, or force it with `node scripts/narrate.mjs --engine kokoro`.
- Want a different character? `node scripts/narrate.mjs --engine kokoro --voice am_michael` (deeper male) or `af_bella`, `am_fenrir`, `bm_george`; adjust `--speed 1.0` (calmer) … `1.12` (more energetic).

## Verification done

- `npm run typecheck` passes (TypeScript strict, React 18, Zod 4).
- Narration regenerated with Kokoro-82M (`af_heart`, speed 1.05) for all 18 scenes and checked with a Whisper speech-to-text round trip: every clip was transcribed back to the intended caption text (e.g. "It starts with a $12 slime.", "Save $25, and Dad adds a $5 bonus." → heard verbatim).
- Rendered the full narrated sample at 1080×1920 (`out/daily-motive-sample.mp4`), verified with `ffprobe` (H.264 + AAC, 66.24 s, 30 fps) and `volumedetect` (mean −21.8 dB, peak −3.7 dB).
- Extracted frames at every scene from a half-res preview and visually inspected each visual type; fixed receipt width, comparison-card text wrapping, balance-scale label margins and note legibility after the first pass.
- `out/final-stills/` contains full-res frames extracted from the delivered MP4.

---

## Notes & caveats

- **Research-backed format**: see [`research/niche-research.md`](research/niche-research.md) for the niche analysis, platform stats, sources and the localisation playbook.
- **Branding is configurable**: the Boring Cents name/handle come from `meta.host` (`displayName` / `handle`) and `settings.watermark`; the outro button text comes from `outro.followText`. To rename the channel everywhere, update `src/schema.ts` default watermark, `src/Episode.tsx`/`Splash.tsx` fallbacks, the example JSON files, and `BRAND` in `app/generator.mjs`.
- **Educational content only**: numbers in the example are illustrative (see the on-screen note on the balance scene); it is not financial advice. The age-7 claim is attributed to the University of Cambridge study cited in-scene (Whitebread & Bingham, 2013).
- **Lorem/voice timing**: narration timing is estimated (`lead`/`tail` + weighted captions), not phoneme-aligned; adjust `--lead`, `--tail` or caption `at` values if you need tighter sync.
- Remotion Company License terms apply to Remotion itself; review them if you ship commercially.
