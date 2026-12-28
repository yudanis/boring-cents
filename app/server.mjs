#!/usr/bin/env node
/**
 * Boring Cents — local web app server.
 *
 *   npm run app                 # http://localhost:3210
 *   npm run app -- --port=3211
 *
 * Simple workflow: Research (YouTube Data API) → Generate prompt + script
 * (template-based) → Render MP4 (Kokoro voiceover + Remotion engine).
 *
 * Built on Node built-ins only (no Express / no build step).
 */
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {BRAND, FORMATS, generate, suggestBriefDetails} from './generator.mjs';
import {
  buildAiIdeasPrompt,
  buildLocalIdeas,
  normalizeAiIdeas,
  normalizeNicheInput,
} from './niches.mjs';
import {
  getNicheSuggestions,
  runDemoResearch,
  runYouTubeResearch,
  searchBooks,
  searchQuotes,
} from './research.mjs';
import {analyzeRenderedVideo} from './viral.mjs';
import {fetchWorldBankRanking, RANKING_TOPICS, searchWorldBankTopic} from './worldbank.mjs';
import {fetchOlympicGoldRanking} from './olympics.mjs';

if (Number(process.versions.node.split('.')[0]) < 18) {
  console.error(
    `Node ${process.versions.node} is too old. This app needs Node 18+ (Node 22 recommended).\n` +
      'If you use nvm: nvm use 22 && npm run app',
  );
  process.exit(1);
}

const appDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(appDir, '..');
const publicDir = path.join(appDir, 'public');
const dataDir = path.join(root, '.data');
const jobsDir = path.join(dataDir, 'jobs');
const rendersDir = path.join(root, 'out', 'renders');
const audioJobsDir = path.join(root, 'public', 'audio', 'web');

for (const dir of [dataDir, jobsDir, rendersDir, audioJobsDir]) {
  mkdirSync(dir, {recursive: true});
}

const settingsPath = path.join(dataDir, 'settings.json');
const researchPath = path.join(dataDir, 'research.json');
const generatedPath = path.join(dataDir, 'last-generated.json');
const rendersMetaPath = path.join(dataDir, 'renders.json');
const nichesPath = path.join(dataDir, 'niches.json');

const portArg = process.argv.find((a) => a.startsWith('--port='));
const port = Number(portArg?.slice('--port='.length) ?? process.env.PORT ?? 3210);
const host = process.env.HOST || '127.0.0.1';

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const readJson = (file, fallback = null) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

const readSettings = () => {
  const s = readJson(settingsPath, {});
  return s && typeof s === 'object' ? s : {};
};
const readNiches = () => {
  const list = readJson(nichesPath, []);
  return Array.isArray(list)
    ? list.filter((n) => n && typeof n === 'object' && String(n.name ?? '').trim())
    : [];
};
const saveNiches = (list) => writeJson(nichesPath, list);
const maskKey = (key) => {
  if (!key) return '';
  const k = String(key);
  if (k.length <= 10) return `${k.slice(0, 2)}…${k.slice(-2)}`;
  return `${k.slice(0, 6)}…${k.slice(-4)}`;
};

const json = (res, status, payload) => {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
};

const readBody = (req, limit = 1_000_000) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('Request body too large'), {status: 413}));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), {status: 400}));
      }
    });
    req.on('error', reject);
  });

const stripAnsi = (s) =>
  String(s)
    // eslint-disable-next-line no-control-regex
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\r/g, '\n');

const slugify = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'boring-cents';

const compactBytes = (n) => {
  const v = Number(n) || 0;
  if (v >= 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB`;
  if (v >= 1024) return `${(v / 1024).toFixed(0)} KB`;
  return `${v} B`;
};

function paths() {
  const python = path.join(root, '.venv-tts', 'bin', 'python');
  const model = path.join(root, 'models', 'kokoro', 'kokoro-v1.0.onnx');
  const voices = path.join(root, 'models', 'kokoro', 'voices-v1.0.bin');
  const cli = path.join(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
  return {python, model, voices, cli};
}

function getStatus() {
  const settings = readSettings();
  const p = paths();
  const active = [...jobs.values()].find((j) =>
    ['queued', 'narrating', 'rendering'].includes(j.status),
  );
  return {
    brand: BRAND,
    formats: ['system', 'mistake', 'myth', 'contrast']
      .map((id) => FORMATS[id])
      .filter(Boolean)
      .map((f) => ({id: f.id, label: f.label, hint: f.hint})),
    hasApiKey: Boolean(settings.apiKey),
    apiKeyHint: maskKey(settings.apiKey),
    aiConfigured: Boolean(settings.ai?.provider && settings.ai?.apiKey),
    aiProvider: settings.ai?.provider || '',
    aiKeyHint: maskKey(settings.ai?.apiKey),
    modelReady:
      existsSync(p.python) && existsSync(p.model) && existsSync(p.voices),
    rendererReady: existsSync(p.cli),
    activeRenderId: active?.id ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Optional AI review (OpenAI / Google Gemini / OpenRouter)            */
/* ------------------------------------------------------------------ */

const AI_PROVIDERS = ['openai', 'gemini', 'openrouter'];

function sanitizeForAi(value, depth = 0) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.slice(0, 8000);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (depth >= 4) return '';
  if (Array.isArray(value)) {
    return value.slice(0, 40).map((item) => sanitizeForAi(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value).slice(0, 40)) {
      out[key] = sanitizeForAi(val, depth + 1);
    }
    return out;
  }
  return '';
}

function parseAiJson(raw) {
  let text = String(raw ?? '').trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  try {
    return JSON.parse(text);
  } catch {
    return {
      score: null,
      verdict: text.slice(0, 1200),
      strengths: [],
      risks: [],
      fixes: [],
      titleIdeas: [],
    };
  }
}

function normalizeAiReview(obj) {
  const arr = (v) => (Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean).slice(0, 10) : []);
  const scoreNum = Number(obj?.score);
  return {
    score: Number.isFinite(scoreNum) ? Math.min(100, Math.max(0, Math.round(scoreNum))) : null,
    verdict: String(obj?.verdict ?? '').slice(0, 1200),
    strengths: arr(obj?.strengths),
    risks: arr(obj?.risks),
    fixes: arr(obj?.fixes),
    titleIdeas: arr(obj?.titleIdeas),
  };
}

async function callAiProvider(provider, apiKey, systemPrompt, userPrompt) {
  const timeout = AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined;
  const stageLabel = 'YouTube Shorts retention strategist';
  if (provider === 'gemini') {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      signal: timeout,
      body: JSON.stringify({
        system_instruction: {parts: [{text: systemPrompt}]},
        contents: [{role: 'user', parts: [{text: userPrompt}]}],
        generationConfig: {temperature: 0.4, responseMimeType: 'application/json'},
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini returned HTTP ${res.status}`);
    }
    return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('') || '';
  }
  const isOpenRouter = provider === 'openrouter';
  const model = isOpenRouter
    ? process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini'
    : process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const url = isOpenRouter
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (isOpenRouter) {
    headers['HTTP-Referer'] = 'http://localhost';
    headers['X-Title'] = 'Boring Cents';
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    signal: timeout,
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: {type: 'json_object'},
      messages: [
        {role: 'system', content: `${systemPrompt} You are a ${stageLabel}.`},
        {role: 'user', content: userPrompt},
      ],
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      data?.error?.message || data?.error || `AI provider returned HTTP ${res.status}`,
    );
  }
  return data?.choices?.[0]?.message?.content || '';
}

async function runAiReview(stage, context, ai) {
  const stageNames = {
    inspiration: 'INSPIRATION SOURCE',
    plan: 'VIDEO PLAN / SCRIPT',
    video: 'RENDERED VIDEO CHECK',
  };
  const systemPrompt = [
    'You are a ruthless YouTube Shorts retention and virality strategist for a money-habits channel aimed at adults.',
    'Evaluate the supplied content honestly for scroll-stopping attention and retention.',
    'Return ONLY valid JSON with this exact shape:',
    '{"score": number 0-100, "verdict": string (one or two punchy sentences), "strengths": string[], "risks": string[], "fixes": string[] (specific rewrite actions), "titleIdeas": string[]}',
    'Keep every item short and concrete. No markdown, no extra keys, no long essays.',
  ].join('\n');
  const userPrompt = `STAGE: ${stageNames[stage] || stage}\nReview the following and predict viral potential / viewer retention.\n\n${JSON.stringify(context, null, 2)}`;
  const raw = await callAiProvider(ai.provider, ai.apiKey, systemPrompt, userPrompt);
  return normalizeAiReview(parseAiJson(raw));
}

/* ------------------------------------------------------------------ */
/* Render jobs                                                         */
/* ------------------------------------------------------------------ */

/** @type {Map<string, any>} */
const jobs = new Map();

const MAX_JOBS = 20;
const trimJobs = () => {
  while (jobs.size > MAX_JOBS) {
    const oldestKey = jobs.keys().next().value;
    jobs.delete(oldestKey);
  }
};

function pushLogs(job, chunk) {
  const text = stripAnsi(chunk);
  for (const rawLine of text.split(/\n+/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.length > 500) {
      job.logs.push(`${line.slice(0, 480)}…`);
    } else {
      job.logs.push(line);
    }
  }
  if (job.logs.length > 260) job.logs.splice(0, job.logs.length - 260);
}

function spawnCapture(args, job, onText) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      env: {...process.env, FORCE_COLOR: '0', NO_COLOR: '1'},
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const feed = (buf) => {
      const text = buf.toString('utf8');
      pushLogs(job, text);
      if (onText) onText(text);
    };
    child.stdout.on('data', feed);
    child.stderr.on('data', feed);
    child.on('error', (error) => resolve({code: -1, error}));
    child.on('close', (code, signal) => resolve({code: code ?? -1, signal}));
  });
}

function publicJob(job, includeLogs = true) {
  return {
    id: job.id,
    status: job.status,
    step: job.step,
    progress: Math.round(job.progress),
    title: job.title,
    description: job.description || '',
    tags: Array.isArray(job.tags) ? job.tags : [],
    error: job.error,
    videoUrl: job.videoUrl,
    fileName: job.fileName,
    size: job.size,
    sizeLabel: job.size ? compactBytes(job.size) : null,
    durationSec: job.durationSec,
    videoCheck: job.videoCheck || null,
    thumbnailUrl: job.thumbnailUrl || null,
    thumbnailFileName: job.thumbnailFileName || null,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt,
    logs: includeLogs ? job.logs.slice(-45) : [],
  };
}

function ffmpegBin() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  for (const candidate of ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg']) {
    if (existsSync(candidate)) return candidate;
  }
  return 'ffmpeg';
}

function runFfmpeg(args) {
  return new Promise((resolve) => {
    let stderr = '';
    let child;
    try {
      child = spawn(ffmpegBin(), args, {cwd: root, stdio: ['ignore', 'ignore', 'pipe']});
    } catch (error) {
      resolve({code: -1, error, stderr});
      return;
    }
    child.stderr.on('data', (buf) => {
      stderr = (stderr + buf.toString('utf8')).slice(-2000);
    });
    child.on('error', (error) => resolve({code: -1, error, stderr}));
    child.on('close', (code) => resolve({code: code ?? -1, stderr}));
  });
}

async function runRenderJob(job, ctx) {
  const {id, silentPath, narratedPath, audioDir, outPath, outName, voice, speed, sceneCount} =
    ctx;
  let audioCleaned = false;
  const cleanupAudio = () => {
    if (audioCleaned) return;
    audioCleaned = true;
    try {
      rmSync(audioDir, {recursive: true, force: true});
    } catch {
      /* ignore */
    }
  };

  try {
    const silentScript = readJson(silentPath, null);
    const skipVoiceover = silentScript?.settings?.voiceoverEngine === 'none';
    let finalScriptPath = narratedPath;
    let narratedScript = null;
    let durationSec = 0;

    /* 1 — voiceover + retiming (skipped for music-only templates) --- */
    if (skipVoiceover) {
      job.status = 'rendering';
      job.step = 'Skipping voiceover — using background beat…';
      job.progress = 21;
      job.logs.push('Voiceover disabled — using the built-in background music track.');
      finalScriptPath = silentPath;
      narratedScript = silentScript;
      durationSec =
        Math.round(
          (silentScript?.scenes ?? []).reduce(
            (sum, s) => sum + (Number(s.duration) || 0),
            0,
          ) * 10,
        ) / 10;
    } else {
      job.status = 'narrating';
      job.step = 'Writing voiceover with Kokoro…';
      job.progress = 1;
      let narrateCarry = '';
      let scenesNarrated = 0;
      const narrate = await spawnCapture(
        [
          'scripts/narrate.mjs',
          '--engine',
          'kokoro',
          '--in',
          silentPath,
          '--out',
          narratedPath,
          '--audio-dir',
          audioDir,
          '--voice',
          voice,
          '--speed',
          String(speed),
        ],
        job,
        (text) => {
          narrateCarry = (narrateCarry + stripAnsi(text)).slice(-5000);
          const matches = [...narrateCarry.matchAll(/Scene\s+(\d+)\s+\(/g)];
          if (matches.length > 0) {
            const n = Number(matches[matches.length - 1][1]);
            if (n > scenesNarrated) {
              scenesNarrated = n;
              job.progress = 1 + (scenesNarrated / Math.max(1, sceneCount)) * 19;
              job.step = `Voiceover ${scenesNarrated}/${sceneCount} scenes…`;
            }
          }
        },
      );
      if (narrate.error) throw narrate.error;
      if (narrate.code !== 0 || !existsSync(narratedPath)) {
        throw new Error(
          'Voiceover generation failed. If this is the first run, check that Kokoro TTS is set up (`npm run setup:tts`).',
        );
      }
      narratedScript = readJson(narratedPath, null);
      durationSec =
        Math.round(
          (narratedScript?.scenes ?? []).reduce(
            (sum, s) => sum + (Number(s.duration) || 0),
            0,
          ) * 10,
        ) / 10;
    }

    /* 2 — Remotion render ------------------------------------------- */
    job.status = 'rendering';
    job.step = 'Rendering frames…';
    job.progress = 21;
    let renderCarry = '';
    const render = await spawnCapture(
      [
        'scripts/render.mjs',
        '--script',
        finalScriptPath,
        '--out',
        outPath,
        '--concurrency',
        '4',
      ],
      job,
      (text) => {
        renderCarry = (renderCarry + stripAnsi(text)).slice(-6000);
        const re = /(?:Encoded|Rendered|Stitched)\s+(\d+)\s*\/\s*(\d+)/g;
        let last = null;
        let m;
        while ((m = re.exec(renderCarry))) last = m;
        if (last) {
          const done = Number(last[1]);
          const total = Number(last[2]);
          if (total > 0) {
            const ratio = Math.min(1, done / total);
            job.progress = 21 + ratio * 78;
            job.step = `Rendering frames — ${Math.round(ratio * 100)}% (${done}/${total})`;
          }
        }
      },
    );
    if (render.error) throw render.error;
    if (render.code !== 0 || !existsSync(outPath)) {
      throw new Error('The renderer stopped before finishing. See the log below for details.');
    }

    const stat = statSync(outPath);
    const videoCheck = analyzeRenderedVideo({
      script: narratedScript || readJson(silentPath, null),
      durationSec,
      sizeBytes: stat.size,
    });
    job.videoCheck = videoCheck;
    job.logs.push(`Viral potential check → ${videoCheck.score}/100 (${videoCheck.grade})`);

    /* 3 — thumbnail JPG: clean still of the hook scene --------------- */
    let thumbnailFileName = null;
    let thumbnailUrl = null;
    const thumbDir = path.join(jobsDir, id);
    try {
      const thumbBase = outName.replace(/\.mp4$/i, '');
      const thumbJpgName = `${thumbBase}.jpg`;
      const thumbJpgPath = path.join(rendersDir, thumbJpgName);
      const thumbPng = path.join(thumbDir, 'thumbnail.png');
      const thumbScriptPath = path.join(thumbDir, 'thumbnail.script.json');
      let ok = false;

      const firstScene = narratedScript?.scenes?.[0];
      if (firstScene) {
        const cleanFirst = {
          ...firstScene,
          captions: [],
          duration: Math.max(4, Number(firstScene.duration) || 4),
        };
        delete cleanFirst.voiceover;
        const thumbScript = {
          ...narratedScript,
          scenes: [cleanFirst],
          settings: {...(narratedScript.settings || {}), showProgress: false},
        };
        writeJson(thumbScriptPath, thumbScript);
        const still = await spawnCapture(
          ['scripts/render.mjs', '--script', thumbScriptPath, '--out', thumbPng, '--still', '2.0'],
          job,
        );
        if (still.code === 0 && existsSync(thumbPng)) {
          const conv = await runFfmpeg([
            '-y',
            '-i',
            thumbPng,
            '-frames:v',
            '1',
            '-q:v',
            '2',
            thumbJpgPath,
          ]);
          ok = conv.code === 0 && existsSync(thumbJpgPath);
        }
      }

      /* Fallback: grab a frame from the finished video. */
      if (!ok) {
        const firstDur = Number(narratedScript?.scenes?.[0]?.duration) || 4;
        const at = Math.max(1.8, Math.min(3.2, firstDur - 1.0));
        const frame = await runFfmpeg([
          '-y',
          '-ss',
          at.toFixed(2),
          '-i',
          outPath,
          '-frames:v',
          '1',
          '-q:v',
          '2',
          thumbJpgPath,
        ]);
        ok = frame.code === 0 && existsSync(thumbJpgPath);
      }

      try {
        rmSync(thumbPng, {force: true});
        rmSync(thumbScriptPath, {force: true});
      } catch {
        /* ignore */
      }

      if (ok) {
        thumbnailFileName = thumbJpgName;
        thumbnailUrl = `/renders/${encodeURIComponent(thumbJpgName)}`;
        job.logs.push(`Thumbnail → out/renders/${thumbJpgName}`);
      } else {
        job.logs.push('Thumbnail could not be generated.');
      }
    } catch {
      job.logs.push('Thumbnail could not be generated.');
    }

    job.status = 'done';
    job.step = 'Video ready';
    job.progress = 100;
    job.videoUrl = `/renders/${encodeURIComponent(outName)}`;
    job.fileName = outName;
    job.thumbnailUrl = thumbnailUrl;
    job.thumbnailFileName = thumbnailFileName;
    job.size = stat.size;
    job.durationSec = Number.isFinite(durationSec) ? durationSec : null;
    job.finishedAt = new Date().toISOString();
    job.logs.push(`Done → out/renders/${outName} (${compactBytes(stat.size)})`);

    const list = readJson(rendersMetaPath, []);
    const next = [
      {
        fileName: outName,
        title: job.title,
        description: job.description || '',
        tags: Array.isArray(job.tags) ? job.tags : [],
        size: stat.size,
        durationSec: job.durationSec,
        videoCheck: job.videoCheck || null,
        thumbnailFileName,
        createdAt: job.finishedAt,
      },
      ...(Array.isArray(list) ? list.filter((x) => x.fileName !== outName) : []),
    ].slice(0, 30);
    writeJson(rendersMetaPath, next);
  } catch (error) {
    job.status = 'error';
    job.step = 'Render failed';
    job.error = error?.friendly || error?.message || 'Render failed';
    job.logs.push(`Error: ${job.error}`);
    job.finishedAt = new Date().toISOString();
    try {
      rmSync(outPath, {force: true});
    } catch {
      /* ignore */
    }
  } finally {
    cleanupAudio();
  }
}

function startRender(episode, options = {}) {
  const id = randomUUID().slice(0, 8);
  const voice = String(options.voice || 'af_bella');
  const speed = Math.min(1.6, Math.max(0.5, Number(options.speed) || 1.05));
  const jobDir = path.join(jobsDir, id);
  mkdirSync(jobDir, {recursive: true});
  const silentPath = path.join(jobDir, 'episode.json');
  const narratedPath = path.join(jobDir, 'episode.narrated.json');
  const audioDir = path.join(audioJobsDir, id);
  const title = episode.meta?.title || 'Untitled Boring Cents video';
  const outName = `${slugify(title)}-${id}.mp4`;
  const outPath = path.join(rendersDir, outName);
  const description =
    typeof options.description === 'string' ? options.description.trim().slice(0, 5000) : '';
  const tags = Array.isArray(options.tags)
    ? options.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 30)
    : [];
  writeJson(silentPath, episode);

  const job = {
    id,
    status: 'queued',
    step: 'Starting render…',
    progress: 0,
    title,
    description,
    tags,
    error: null,
    videoUrl: null,
    fileName: null,
    thumbnailUrl: null,
    thumbnailFileName: null,
    size: null,
    durationSec: null,
    videoCheck: null,
    createdAt: new Date().toISOString(),
    finishedAt: null,
    logs: [],
  };
  jobs.set(id, job);
  trimJobs();

  const expectedScenes = Array.isArray(episode.scenes) ? episode.scenes.length : 0;
  runRenderJob(job, {
    id,
    silentPath,
    narratedPath,
    audioDir,
    outPath,
    outName,
    voice,
    speed,
    sceneCount: expectedScenes,
  });
  return job;
}

/* ------------------------------------------------------------------ */
/* Static assets + rendered video streaming (Range support)            */
/* ------------------------------------------------------------------ */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
};

function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const filePath = path.resolve(publicDir, rel);
  if (!filePath.startsWith(publicDir + path.sep) && filePath !== publicDir) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': statSync(filePath).size,
    'Cache-Control': ext === '.woff2' ? 'public, max-age=604800' : 'no-cache',
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  createReadStream(filePath).pipe(res);
}

function serveRender(req, res, pathname) {
  let name;
  try {
    name = decodeURIComponent(pathname.slice('/renders/'.length));
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const lower = name.toLowerCase();
  const isVideo = lower.endsWith('.mp4');
  const isImage = lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png');
  if (!name || path.basename(name) !== name || (!isVideo && !isImage)) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const filePath = path.join(rendersDir, name);
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('Render not found');
    return;
  }
  const size = statSync(filePath).size;
  if (isImage) {
    res.writeHead(200, {
      'Content-Type': lower.endsWith('.png') ? 'image/png' : 'image/jpeg',
      'Content-Length': size,
      'Cache-Control': 'no-store',
      'Content-Disposition': `inline; filename="${name}"`,
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(filePath).pipe(res);
    return;
  }
  const range = req.headers.range;
  const baseHeaders = {
    'Content-Type': 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
    'Content-Disposition': `inline; filename="${name}"`,
  };
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      let start = m[1] === '' ? null : Number(m[1]);
      let end = m[2] === '' ? null : Number(m[2]);
      if (start === null && end === null) {
        // malformed; fall through to full file
      } else {
        if (start === null) {
          start = Math.max(0, size - end);
          end = size - 1;
        } else if (end === null || end >= size) {
          end = size - 1;
        }
        if (start > end || start >= size) {
          res.writeHead(416, {'Content-Range': `bytes */${size}`});
          res.end();
          return;
        }
        res.writeHead(206, {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${size}`,
          'Content-Length': end - start + 1,
        });
        if (req.method === 'HEAD') return res.end();
        createReadStream(filePath, {start, end}).pipe(res);
        return;
      }
    }
  }
  res.writeHead(200, {...baseHeaders, 'Content-Length': size});
  if (req.method === 'HEAD') return res.end();
  createReadStream(filePath).pipe(res);
}

function listRenders() {
  const meta = readJson(rendersMetaPath, []);
  const metaByFile = new Map(
    (Array.isArray(meta) ? meta : []).map((item) => [item.fileName, item]),
  );
  if (!existsSync(rendersDir)) return [];
  return readdirSync(rendersDir)
    .filter((name) => name.toLowerCase().endsWith('.mp4'))
    .map((name) => {
      const st = statSync(path.join(rendersDir, name));
      const info = metaByFile.get(name) || {};
      const thumbName = info.thumbnailFileName || name.replace(/\.mp4$/i, '.jpg');
      const hasThumb = existsSync(path.join(rendersDir, thumbName));
      return {
        fileName: name,
        title: info.title || name.replace(/\.mp4$/i, ''),
        description: info.description || '',
        tags: Array.isArray(info.tags) ? info.tags : [],
        size: st.size,
        sizeLabel: compactBytes(st.size),
        durationSec: info.durationSec ?? null,
        videoCheck: info.videoCheck || null,
        createdAt: info.createdAt || st.mtime.toISOString(),
        videoUrl: `/renders/${encodeURIComponent(name)}`,
        thumbnailUrl: hasThumb ? `/renders/${encodeURIComponent(thumbName)}` : null,
        thumbnailFileName: hasThumb ? thumbName : null,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 15);
}

/* ------------------------------------------------------------------ */
/* HTTP router                                                         */
/* ------------------------------------------------------------------ */

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  try {
    /* --- rendered videos ---------------------------------------- */
    if (pathname.startsWith('/renders/')) {
      if (method === 'GET' || method === 'HEAD') return serveRender(req, res, pathname);
      return json(res, 405, {error: 'Method not allowed'});
    }

    /* --- API ----------------------------------------------------- */
    if (pathname.startsWith('/api/')) {
      /* --- niches -------------------------------------------------- */
      if (pathname === '/api/niches' && method === 'GET') {
        return json(res, 200, {niches: readNiches()});
      }

      if (pathname === '/api/niches' && method === 'POST') {
        const body = await readBody(req);
        const input = normalizeNicheInput(body.niche && typeof body.niche === 'object' ? body.niche : body);
        if (!input.name) {
          return json(res, 400, {error: 'Give your niche a name first — e.g. “chess openings”.'});
        }
        const niches = readNiches();
        const incomingId = String(body.id ?? '').trim();
        const sameName = niches.find(
          (n) => String(n.name ?? '').toLowerCase() === input.name.toLowerCase(),
        );
        const existing = incomingId ? niches.find((n) => n.id === incomingId) : sameName;
        const now = new Date().toISOString();
        let niche;
        if (existing) {
          niche = {...existing, ...input, updatedAt: now};
          const index = niches.findIndex((n) => n.id === existing.id);
          niches[index] = niche;
        } else {
          const base = slugify(input.name) || 'niche';
          let id = base;
          let suffix = 2;
          while (niches.some((n) => n.id === id)) {
            id = `${base}-${suffix}`;
            suffix += 1;
          }
          niche = {id, ...input, createdAt: now, updatedAt: now};
          niches.unshift(niche);
        }
        saveNiches(niches);
        return json(res, 200, {niche, niches});
      }

      const nicheMatch = /^\/api\/niches\/([a-zA-Z0-9-]+)$/.exec(pathname);
      if (nicheMatch && method === 'DELETE') {
        const niches = readNiches().filter((n) => n.id !== nicheMatch[1]);
        saveNiches(niches);
        return json(res, 200, {niches});
      }

      if (pathname === '/api/niches/ideas' && method === 'POST') {
        const body = await readBody(req);
        const input = normalizeNicheInput(
          body.niche && typeof body.niche === 'object' ? body.niche : body,
        );
        if (!input.name) {
          return json(res, 400, {error: 'Create or pick a niche first.'});
        }
        const refresh = Math.max(0, Math.trunc(Number(body.refresh) || 0));
        const localIdeas = () => buildLocalIdeas(input, {refresh, count: 8});
        if (body.useAi === true) {
          const settings = readSettings();
          const ai = settings.ai;
          if (!ai?.provider || !ai?.apiKey) {
            return json(res, 400, {
              error: 'Add an AI API key in Setup first (OpenAI, Gemini or OpenRouter).',
              code: 'no-ai-key',
            });
          }
          try {
            const prompts = buildAiIdeasPrompt(input);
            const raw = await callAiProvider(ai.provider, ai.apiKey, prompts.systemPrompt, prompts.userPrompt);
            const parsed = parseAiJson(raw);
            const ideas = normalizeAiIdeas(parsed?.ideas, input);
            if (ideas.length >= 4) {
              return json(res, 200, {
                niche: input,
                ideas,
                source: 'ai',
                provider: ai.provider,
                refresh,
              });
            }
            return json(res, 200, {
              niche: input,
              ideas: localIdeas(),
              source: 'local',
              warning: 'AI returned too few usable ideas — showing built-in ideas instead.',
              refresh,
            });
          } catch (error) {
            const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
            return json(res, 200, {
              niche: input,
              ideas: localIdeas(),
              source: 'local',
              warning: timeout
                ? 'AI idea generation timed out — showing built-in ideas instead.'
                : `AI idea generation failed (${error?.message || 'unknown error'}) — showing built-in ideas instead.`,
              refresh,
            });
          }
        }
        return json(res, 200, {
          niche: input,
          ideas: localIdeas(),
          source: 'local',
          refresh,
        });
      }

      if (pathname === '/api/status' && method === 'GET') {
        return json(res, 200, getStatus());
      }

      if (pathname === '/api/suggestions' && method === 'GET') {
        return json(res, 200, getNicheSuggestions());
      }

      if (pathname === '/api/settings' && method === 'POST') {
        const body = await readBody(req);
        const settings = readSettings();
        if (body.apiKey === '' || body.apiKey === null) {
          delete settings.apiKey;
        } else if (typeof body.apiKey === 'string') {
          const key = body.apiKey.trim();
          if (key.length < 10) {
            return json(res, 400, {error: 'That API key looks too short. Paste the full key from Google Cloud Console.'});
          }
          settings.apiKey = key;
        }
        writeJson(settingsPath, settings);
        return json(res, 200, getStatus());
      }

      if (pathname === '/api/settings/ai' && method === 'POST') {
        const body = await readBody(req);
        const settings = readSettings();
        const provider = String(body.provider ?? '').trim().toLowerCase();
        if (body.apiKey === '' || body.apiKey === null) {
          delete settings.ai;
        } else {
          if (!AI_PROVIDERS.includes(provider)) {
            return json(res, 400, {error: 'Choose an AI provider: OpenAI, Google Gemini or OpenRouter.'});
          }
          const key = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
          if (key.length < 10) {
            return json(res, 400, {error: 'That AI API key looks too short. Paste the full key.'});
          }
          settings.ai = {provider, apiKey: key};
        }
        writeJson(settingsPath, settings);
        return json(res, 200, getStatus());
      }

      if (pathname === '/api/ai/review' && method === 'POST') {
        const body = await readBody(req, 2_000_000);
        const stage = String(body.stage ?? '').trim();
        if (!['inspiration', 'plan', 'video'].includes(stage)) {
          return json(res, 400, {error: 'Unknown review stage.'});
        }
        const settings = readSettings();
        const ai = settings.ai;
        if (!ai?.provider || !ai?.apiKey) {
          return json(res, 400, {
            error: 'Add an AI review API key in Setup first (OpenAI, Gemini or OpenRouter).',
            code: 'no-ai-key',
          });
        }
        try {
          const review = await runAiReview(stage, sanitizeForAi(body.context || {}), ai);
          return json(res, 200, {stage, provider: ai.provider, review});
        } catch (error) {
          const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
          return json(res, 502, {
            error: timeout
              ? 'The AI review timed out. Try again in a moment.'
              : error?.message || 'AI review failed.',
          });
        }
      }

      if (pathname === '/api/ranking/topics' && method === 'GET') {
        return json(res, 200, {
          topics: RANKING_TOPICS.map((topic) => ({
            id: topic.id,
            label: topic.label,
            hint: topic.hint,
          })),
        });
      }

      if (pathname === '/api/ranking/topic' && method === 'POST') {
        const body = await readBody(req);
        const topic = RANKING_TOPICS.find((t) => t.id === String(body.id ?? ''));
        if (!topic) return json(res, 404, {error: 'Unknown ranking topic.'});
        try {
          const result =
            topic.source === 'olympics'
              ? await fetchOlympicGoldRanking({season: topic.season})
              : await fetchWorldBankRanking({
                  countries: topic.countries,
                  indicator: topic.indicator,
                  startYear: topic.startYear,
                  endYear: topic.endYear,
                  yearCount: topic.yearCount,
                  titleOverride: `${topic.label} (${topic.startYear}–${topic.endYear})`,
                });
          return json(res, 200, {
            ...result,
            topic: {id: topic.id, label: topic.label, hint: topic.hint},
            request:
              topic.source === 'olympics'
                ? null
                : {
                    indicator: topic.indicator,
                    countries: topic.countries,
                    startYear: topic.startYear,
                    endYear: topic.endYear,
                    yearCount: topic.yearCount,
                    customIndicator: '',
                  },
          });
        } catch (error) {
          return json(res, 502, {
            error:
              error?.friendly ||
              error?.message ||
              'Could not fetch World Bank data for this topic. Try another topic or check your connection.',
          });
        }
      }

      if (pathname === '/api/ranking/topic-search' && method === 'POST') {
        const body = await readBody(req);
        try {
          const topicText = String(body.topic ?? '');
          if (/\bolympi|\bgold medals?\b/i.test(topicText)) {
            const wantsAll = /summer\s*(?:and|\+|&)\s*winter|winter\s*(?:and|\+|&)\s*summer|all[- ]time|all olymp/i.test(
              topicText,
            );
            const wantsWinter = /winter/i.test(topicText) && !/\bsummer\b/i.test(topicText);
            const season = wantsAll ? 'all' : wantsWinter ? 'winter' : 'summer';
            const result = await fetchOlympicGoldRanking({season});
            return json(res, 200, {
              ...result,
              topic: {
                id: `olympic-gold-${season}`,
                label: topicText,
                hint: `Matched: ${result.indicator.label}`,
              },
              matchedIndicator: result.indicator,
              matches: [result.indicator],
              request: null,
            });
          }
          const found = await searchWorldBankTopic(body.topic);
          const result = await fetchWorldBankRanking({
            countries: found.countries,
            indicator: found.indicator.code,
            startYear: found.startYear,
            endYear: found.endYear,
            yearCount: found.yearCount,
          });
          return json(res, 200, {
            ...result,
            topic: {
              id: 'custom',
              label: found.topic,
              hint: `Matched: ${found.indicator.label}`,
            },
            matchedIndicator: found.indicator,
            matches: found.matches,
            request: {
              indicator: found.indicator.code,
              customIndicator: found.indicator.code,
              countries: found.countries,
              startYear: found.startYear,
              endYear: found.endYear,
              yearCount: found.yearCount,
            },
          });
        } catch (error) {
          return json(res, 502, {
            error:
              error?.friendly ||
              error?.message ||
              'Could not find World Bank data for that topic. Try another phrasing or paste your own CSV.',
          });
        }
      }

      if (pathname === '/api/ranking/worldbank' && method === 'POST') {
        const body = await readBody(req);
        try {
          const result = await fetchWorldBankRanking({
            countries: body.countries,
            indicator: body.indicator,
            customIndicator: body.customIndicator,
            startYear: body.startYear,
            endYear: body.endYear,
            yearCount: body.yearCount,
          });
          return json(res, 200, result);
        } catch (error) {
          return json(res, 502, {
            error:
              error?.friendly ||
              error?.message ||
              'Could not fetch World Bank data. Try another indicator or year range.',
          });
        }
      }

      if (pathname === '/api/preset' && method === 'POST') {
        const body = await readBody(req);
        return json(res, 200, suggestBriefDetails(String(body.idea ?? '')));
      }

      if (pathname === '/api/research' && method === 'POST') {
        const body = await readBody(req);
        const query = String(body.query ?? '').trim();
        if (!query) return json(res, 400, {error: 'Enter a niche or keyword to research.'});
        const opts = {
          query,
          timeframeDays: Number(body.timeframeDays) || 0,
          regionCode: String(body.regionCode ?? '').toUpperCase(),
          order: String(body.order ?? 'viewCount'),
          shortsOnly: body.shortsOnly !== false,
          minViews: Number(body.minViews) || 0,
          maxResults: Number(body.maxResults) || 50,
        };
        const settings = readSettings();
        let result;
        if (!settings.apiKey) {
          // No key yet: return clearly-labelled sample data.
          result = runDemoResearch(opts);
          result.demoReason = 'no-key';
        } else {
          try {
            result = await runYouTubeResearch(opts, settings.apiKey);
          } catch (error) {
            return json(res, 502, {
              error: error?.friendly || error?.message || 'YouTube research failed.',
              code: error?.code || 'error',
            });
          }
        }
        writeJson(researchPath, result);
        return json(res, 200, result);
      }

      if (pathname === '/api/research/books' && method === 'POST') {
        const body = await readBody(req);
        const query = String(body.query ?? '').trim();
        if (!query) return json(res, 400, {error: 'Enter a book title, author or topic to search.'});
        try {
          const result = await searchBooks(query);
          writeJson(path.join(dataDir, 'research-books.json'), result);
          return json(res, 200, result);
        } catch (error) {
          return json(res, 502, {error: error?.friendly || error?.message || 'Book search failed.'});
        }
      }

      if (pathname === '/api/research/quotes' && method === 'POST') {
        const body = await readBody(req);
        const query = String(body.query ?? '').trim();
        if (!query) return json(res, 400, {error: 'Enter a topic, author or phrase to search quotes.'});
        try {
          const result = await searchQuotes(query);
          writeJson(path.join(dataDir, 'research-quotes.json'), result);
          return json(res, 200, result);
        } catch (error) {
          return json(res, 502, {error: error?.friendly || error?.message || 'Quote search failed.'});
        }
      }

      if (pathname === '/api/research/latest' && method === 'GET') {
        return json(res, 200, {result: readJson(researchPath, null)});
      }

      if (pathname === '/api/generate' && method === 'POST') {
        const body = await readBody(req);
        const brief = body.brief && typeof body.brief === 'object' ? body.brief : {};
        const researchContext =
          body.researchContext && typeof body.researchContext === 'object'
            ? body.researchContext
            : null;
        try {
          const improve = body.improve === true;
          const improveLevel = Math.max(1, Math.trunc(Number(body.improveLevel) || 1));
          const result = generate(brief, researchContext, {improve, improveLevel});
          const saved = {
            ...result,
            improved: improve,
            improveLevel: improve ? improveLevel : 0,
            researchContext,
            generatedAt: new Date().toISOString(),
          };
          writeJson(generatedPath, saved);
          return json(res, 200, saved);
        } catch (error) {
          return json(res, 400, {error: error?.message || 'Could not generate the script.'});
        }
      }

      if (pathname === '/api/generated/latest' && method === 'GET') {
        return json(res, 200, {result: readJson(generatedPath, null)});
      }

      if (pathname === '/api/render' && method === 'POST') {
        const body = await readBody(req, 5_000_000);
        const episode = body.episode;
        if (!episode || typeof episode !== 'object' || !Array.isArray(episode.scenes) || episode.scenes.length === 0) {
          return json(res, 400, {error: 'No generated video plan found. Generate a prompt and script first.'});
        }
        const status = getStatus();
        if (!status.modelReady) {
          return json(res, 400, {
            error:
              'Neural voice (Kokoro) is not set up yet. Run `npm run setup:tts` once, then try again.',
          });
        }
        if (!status.rendererReady) {
          return json(res, 400, {
            error: 'Remotion is not installed. Run `npm install` in the project folder.',
          });
        }
        if (status.activeRenderId) {
          return json(res, 409, {
            error: 'A render is already running. Wait for it to finish before starting another.',
            activeRenderId: status.activeRenderId,
          });
        }
        const job = startRender(episode, {
          voice: body.voice,
          speed: body.speed,
          description: body.description,
          tags: body.tags,
        });
        return json(res, 202, {jobId: job.id, job: publicJob(job)});
      }

      if (pathname === '/api/renders' && method === 'GET') {
        return json(res, 200, {renders: listRenders()});
      }

      const renderMatch = /^\/api\/render\/([a-zA-Z0-9-]+)$/.exec(pathname);
      if (renderMatch && method === 'GET') {
        const job = jobs.get(renderMatch[1]);
        if (!job) return json(res, 404, {error: 'Render job not found.'});
        return json(res, 200, publicJob(job));
      }

      return json(res, 404, {error: 'Unknown API endpoint.'});
    }

    /* --- static app --------------------------------------------- */
    if (method === 'GET' || method === 'HEAD') {
      return serveStatic(req, res, pathname);
    }
    res.writeHead(405);
    res.end('Method not allowed');
  } catch (error) {
    const status = error?.status && Number.isInteger(error.status) ? error.status : 500;
    if (!res.headersSent) {
      json(res, status, {error: error?.message || 'Internal server error'});
    } else {
      res.end();
    }
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Start with another port: npm run app -- --port=3211`);
  } else {
    console.error(error);
  }
  process.exit(1);
});

server.listen(port, host, () => {
  const st = getStatus();
  console.log('');
  console.log('  Boring Cents — simple video studio');
  console.log(`  Open:       http://localhost:${port}`);
  console.log(`  Research:   ${st.hasApiKey ? `YouTube Data API key saved (${st.apiKeyHint})` : 'no API key yet — sample data will be shown'}`);
  console.log(`  Voice:      ${st.modelReady ? 'Kokoro neural TTS ready' : 'not set up — run `npm run setup:tts` once'}`);
  console.log(`  Renderer:   ${st.rendererReady ? 'Remotion ready' : 'not installed — run `npm install`'}`);
  console.log('');
});
