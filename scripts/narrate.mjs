#!/usr/bin/env node
/**
 * Generate narration for every scene and write a new episode JSON whose scene
 * durations match the generated audio.
 *
 *   node scripts/narrate.mjs                      # auto: Kokoro neural TTS if installed, else macOS `say`
 *   node scripts/narrate.mjs --engine kokoro      # force Kokoro-82M (local, human-like)
 *   node scripts/narrate.mjs --engine say         # force classic macOS `say`
 *   node scripts/narrate.mjs --voice af_bella --speed 1.0
 *   node scripts/narrate.mjs --in src/data/episode.json --out src/data/episode.narrated.json
 *
 * Engines
 *   kokoro  Local neural TTS (Kokoro-82M ONNX). Needs `bash scripts/setup-tts.sh` once.
 *           Voices: af_heart (default), af_bella, af_sarah, am_michael, am_fenrir, bm_george, …
 *   say     macOS built-in `say` (robotic fallback). Voices: Samantha, Daniel, …
 *
 * - Captions in the source script are joined into the narration text.
 * - WAV files are written to public/audio/ and referenced as `voiceover`.
 * - Each caption gets an approximate `at` time (seconds from scene start).
 * - Re-run this after editing any caption text so the audio and timings update.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const opts = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    const key = a.slice(2);
    const next = args[i + 1];
    if (next === undefined || next.startsWith('--')) {
      opts[key] = true;
    } else {
      opts[key] = next;
      i++;
    }
  }
}

const inPath = path.resolve(root, opts.in ?? 'src/data/episode.json');
const outPath = path.resolve(root, opts.out ?? 'src/data/episode.narrated.json');
const publicDir = path.join(root, 'public');
const audioDir = path.resolve(root, opts['audio-dir'] ?? 'public/audio');
if (audioDir !== publicDir && !audioDir.startsWith(publicDir + path.sep)) {
  console.error(`--audio-dir must be inside public/ so Remotion's staticFile() can serve the WAVs (got ${audioDir}).`);
  process.exit(1);
}
const audioRel = path.relative(publicDir, audioDir).split(path.sep).join('/');
const lead = opts.lead !== undefined ? Number(opts.lead) : 0.15;
const tail = opts.tail !== undefined ? Number(opts.tail) : 0.28;
const dataFormat = 'LEI16@22050';

const script = JSON.parse(readFileSync(inPath, 'utf8'));
const settings = script.settings ?? {};

/* ------------------------------------------------------------------ */
/* Pick the TTS engine                                                 */
/* ------------------------------------------------------------------ */

const venvPython = path.join(root, '.venv-tts', 'bin', 'python');
const requestedEngine = String(opts.engine ?? settings.voiceoverEngine ?? 'auto');
if (requestedEngine === 'none') {
  console.log('Voiceover disabled (engine "none") — keeping scene durations and writing script without audio.');
  writeFileSync(outPath, `${JSON.stringify(script, null, 2)}\n`);
  process.exit(0);
}
const engine =
  requestedEngine === 'auto' ? (existsSync(venvPython) ? 'kokoro' : 'say') : requestedEngine;

if (engine !== 'kokoro' && engine !== 'say') {
  console.error(`Unknown --engine "${engine}". Use "kokoro", "say" or "auto".`);
  process.exit(1);
}

const python = opts.python ?? process.env.KOKORO_PYTHON ?? (existsSync(venvPython) ? venvPython : 'python3');
const modelPath = path.resolve(root, opts.model ?? 'models/kokoro/kokoro-v1.0.onnx');
const voicesPath = path.resolve(root, opts.voices ?? 'models/kokoro/voices-v1.0.bin');
const kokoroVoice = String(opts.voice ?? settings.kokoroVoice ?? 'af_bella');
const kokoroSpeed = Number(opts.speed ?? settings.kokoroSpeed ?? 1.05);
const kokoroLang = String(opts.lang ?? settings.kokoroLang ?? 'en-us');
const sayVoice = String(opts.voice ?? settings.narrator ?? 'Samantha');
const sayRate = String(opts.rate ?? settings.narratorRate ?? 180);

if (engine === 'kokoro') {
  if (!existsSync(modelPath) || !existsSync(voicesPath)) {
    console.error(
      `Kokoro model files not found:\n  ${path.relative(root, modelPath)}\n  ${path.relative(root, voicesPath)}\n` +
        'Run `bash scripts/setup-tts.sh` once (or `npm run setup:tts`), or pass --engine say.',
    );
    process.exit(1);
  }
} else if (process.platform !== 'darwin') {
  console.error('The `say` engine needs macOS. Use --engine kokoro (after `bash scripts/setup-tts.sh`) or provide your own audio.');
  process.exit(1);
}

mkdirSync(audioDir, {recursive: true});

/** Parse a RIFF/WAVE file and return its duration in seconds. */
const wavDuration = (file) => {
  const buf = readFileSync(file);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Not a WAV file');
  }
  let offset = 12;
  let sampleRate = 22050;
  let channels = 1;
  let bits = 16;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') {
      channels = buf.readUInt16LE(body + 2);
      sampleRate = buf.readUInt32LE(body + 4);
      bits = buf.readUInt16LE(body + 14);
    } else if (id === 'data') {
      dataSize = Math.min(size, buf.length - body);
      break;
    }
    offset = body + size + (size % 2);
  }
  return dataSize / (sampleRate * channels * (bits / 8));
};

const captionText = (c) => (typeof c === 'string' ? c : c.text);
const pad2 = (n) => String(n).padStart(2, '0');

/** Rough spoken-length weight for a caption token (digits/currency expanded). */
const tokenWeight = (token) => {
  const spoken = token
    .replace(/\$(\d[\d,]*)/g, '$1 dollars')
    .replace(/%/g, ' percent ')
    .replace(/[^a-zA-Z0-9,.' ]/g, ' ')
    .trim();
  const letters = spoken.replace(/[^a-zA-Z0-9]/g, '').length;
  let weight = Math.max(2, letters * 1.05);
  if (/[.!?]$/.test(token)) weight += 4;
  else if (/[,;:]$/.test(token)) weight += 1.5;
  return weight;
};

const round2 = (n) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------ */
/* Collect scenes and synthesise all clips                             */
/* ------------------------------------------------------------------ */

const entries = script.scenes.map((scene, index) => {
  const tokens = (scene.captions ?? []).map(captionText).filter((t) => t && t.trim().length > 0);
  const fileName = `scene-${pad2(index + 1)}.wav`;
  return {scene, index, tokens, fileName, wavPath: path.join(audioDir, fileName)};
});

const jobs = entries
  .filter((e) => e.tokens.length > 0)
  .map((e) => ({id: `scene-${pad2(e.index + 1)}`, text: e.tokens.join(' '), out: e.wavPath}));

if (engine === 'kokoro') {
  console.log(
    `Engine: Kokoro (${path.basename(python)}) · voice ${kokoroVoice} · speed ${kokoroSpeed} · ${jobs.length} clips`,
  );
  if (jobs.length > 0) {
    const tmp = mkdtempSync(path.join(tmpdir(), 'daily-motive-tts-'));
    const batchPath = path.join(tmp, 'batch.json');
    writeFileSync(batchPath, JSON.stringify(jobs, null, 2));
    const res = spawnSync(
      python,
      [
        path.join(root, 'scripts', 'tts_kokoro.py'),
        '--batch',
        batchPath,
        '--voice',
        kokoroVoice,
        '--speed',
        String(kokoroSpeed),
        '--lang',
        kokoroLang,
        '--model',
        modelPath,
        '--voices',
        voicesPath,
      ],
      {cwd: root, stdio: 'inherit'},
    );
    rmSync(tmp, {recursive: true, force: true});
    if (res.error || res.status !== 0) {
      console.error(
        `Kokoro synthesis failed: ${res.error?.message ?? `exit code ${res.status}`}\n` +
          'If dependencies are missing, run `bash scripts/setup-tts.sh`.',
      );
      process.exit(1);
    }
  }
} else {
  console.log(`Engine: macOS say · voice ${sayVoice} · rate ${sayRate} wpm · ${jobs.length} clips`);
  for (const job of jobs) {
    const sayArgs = [
      '-v',
      sayVoice,
      '-r',
      sayRate,
      '--file-format=WAVE',
      `--data-format=${dataFormat}`,
      '-o',
      job.out,
      job.text,
    ];
    const res = spawnSync('say', sayArgs, {encoding: 'utf8'});
    if (res.error || res.status !== 0) {
      console.error(`say failed for ${job.id}: ${res.error?.message ?? res.stderr ?? res.status}`);
      process.exit(1);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Optional voice polish: presence EQ + compression + limiter          */
/* Keeps the narration crisp and consistently loud for short-form.     */
/* Disable with --no-enhance.                                          */
/* ------------------------------------------------------------------ */

if (opts['no-enhance'] !== true && jobs.length > 0) {
  const ffmpegEnv = process.env.FFMPEG_PATH;
  const ffmpegBin =
    ffmpegEnv ||
    ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg'].find((p) =>
      existsSync(p),
    ) ||
    'ffmpeg';
  const filter =
    'highpass=f=70,equalizer=f=3200:t=q:w=1.1:g=2.2,acompressor=threshold=-18dB:ratio=3:attack=5:release=80:makeup=1.5,alimiter=limit=0.95';
  let polished = 0;
  for (const job of jobs) {
    const tmpOut = job.out.replace(/\.wav$/i, '.polish.wav');
    const res = spawnSync(
      ffmpegBin,
      ['-y', '-loglevel', 'error', '-i', job.out, '-af', filter, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', tmpOut],
      {encoding: 'utf8'},
    );
    if (!res.error && res.status === 0 && existsSync(tmpOut)) {
      try {
        writeFileSync(job.out, readFileSync(tmpOut));
        rmSync(tmpOut, {force: true});
        polished++;
      } catch {
        try {
          rmSync(tmpOut, {force: true});
        } catch {
          /* ignore */
        }
      }
    } else {
      try {
        rmSync(tmpOut, {force: true});
      } catch {
        /* ignore */
      }
    }
  }
  console.log(
    `Voice polish: EQ + compression + limiter on ${polished}/${jobs.length} clips${polished ? '' : ' (skipped — ffmpeg unavailable)'}`,
  );
}

/* ------------------------------------------------------------------ */
/* Retime scenes + caption timestamps                                  */
/* ------------------------------------------------------------------ */

let total = 0;
script.scenes = entries.map(({scene, index, tokens, fileName, wavPath}) => {
  const next = {...scene};

  if (tokens.length === 0) {
    next.captions = [];
    total += Number(next.duration) || 0;
    console.log(`Scene ${pad2(index + 1)} (${next.visual?.type}): no captions — kept ${next.duration}s`);
    return next;
  }

  const audioDur = wavDuration(wavPath);
  const splash = next.visual?.type === 'outro' ? Number(script.settings?.splashSeconds ?? 0) : 0;
  // Hold the outro a little longer before the end-card splash so the voiceover
  // finishes and the Follow button is readable; keep short scenes on screen.
  const duration =
    splash > 0
      ? Math.max(3, round2(lead + audioDur + 0.75 + splash))
      : Math.max(2.6, round2(lead + audioDur + tail));

  // Distribute caption start times across the spoken audio by token weight.
  const weights = tokens.map(tokenWeight);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  let cursor = 0;
  next.captions = tokens.map((token, i) => {
    const at = round2(Math.min(duration - 0.2, lead + (cursor / weightSum) * audioDur));
    cursor += weights[i];
    return {text: token, at};
  });

  next.duration = duration;
  next.voiceover = `${audioRel}/${fileName}`;
  total += duration;
  console.log(
    `Scene ${pad2(index + 1)} (${next.visual?.type}): ${audioDur.toFixed(2)}s audio → ${duration.toFixed(2)}s scene`,
  );
  return next;
});

writeFileSync(outPath, JSON.stringify(script, null, 2) + '\n');
const voiceLabel =
  engine === 'kokoro' ? `Kokoro "${kokoroVoice}" @ speed ${kokoroSpeed}` : `say "${sayVoice}" @ ${sayRate} wpm`;
console.log(`\nWrote ${path.relative(root, outPath)} · total ${total.toFixed(1)}s · ${voiceLabel}`);
