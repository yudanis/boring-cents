#!/usr/bin/env node
/**
 * Render the Remotion "Episode" composition from a JSON script.
 *
 *   node scripts/render.mjs                         # full render of src/data/episode.json
 *   node scripts/render.mjs --script src/data/episode.narrated.json --out out/narrated.mp4
 *   node scripts/render.mjs --still 12.5            # single PNG at 12.5 seconds
 *   node scripts/render.mjs --still 30 --scale 0.5  # half-size PNG
 *
 * Works with any Node 18+ (uses process.execPath to run the local Remotion CLI,
 * so no global `npx` / PATH setup is needed once dependencies are installed).
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');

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

const scriptPath = path.resolve(root, opts.script ?? 'src/data/episode.json');
const outPath = path.resolve(root, opts.out ?? (opts.still !== undefined ? 'out/still.png' : 'out/episode.mp4'));

if (!existsSync(cli)) {
  console.error('Remotion CLI not found. Run `npm install` first.');
  process.exit(1);
}
if (!existsSync(scriptPath)) {
  console.error(`Script not found: ${scriptPath}`);
  process.exit(1);
}

let script;
try {
  script = JSON.parse(readFileSync(scriptPath, 'utf8'));
} catch (error) {
  console.error(`Could not parse ${scriptPath}: ${error.message}`);
  process.exit(1);
}

const fps = script.settings?.fps ?? 30;
const totalSeconds = (script.scenes ?? []).reduce((sum, s) => sum + (Number(s.duration) || 0), 0);
if (totalSeconds <= 0) {
  console.error('Script has no scenes with a positive duration.');
  process.exit(1);
}

const tmp = mkdtempSync(path.join(tmpdir(), 'daily-motive-'));
const propsPath = path.join(tmp, 'props.json');
writeFileSync(propsPath, JSON.stringify({script}));

const remotionArgs = [];
const isStill = opts.still !== undefined;

if (isStill) {
  const seconds = Number(opts.still);
  if (!Number.isFinite(seconds) || seconds < 0) {
    console.error('--still expects a time in seconds, e.g. --still 12.5');
    process.exit(1);
  }
  const frame = Math.min(Math.round(totalSeconds * fps) - 1, Math.round(seconds * fps));
  remotionArgs.push('still', 'src/index.ts', 'Episode', outPath, `--frame=${frame}`);
  console.log(`Still @ ${seconds}s (frame ${frame}) → ${path.relative(root, outPath)}`);
} else {
  remotionArgs.push('render', 'src/index.ts', 'Episode', outPath, '--codec=h264');
  console.log(
    `Rendering ${script.scenes.length} scenes · ${totalSeconds.toFixed(1)}s · ${fps} fps → ${path.relative(root, outPath)}`,
  );
}

remotionArgs.push(`--props=${propsPath}`);
if (opts.scale) remotionArgs.push(`--scale=${opts.scale}`);
if (opts.concurrency) remotionArgs.push(`--concurrency=${opts.concurrency}`);
if (opts.crf) remotionArgs.push(`--crf=${opts.crf}`);
if (opts.quality) remotionArgs.push(`--image-format=jpeg`, `--jpeg-quality=${opts.quality}`);
if (opts.frames) remotionArgs.push(`--frames=${opts.frames}`);

const result = spawnSync(process.execPath, [cli, ...remotionArgs], {
  cwd: root,
  stdio: 'inherit',
  env: {...process.env, FORCE_COLOR: process.env.FORCE_COLOR ?? '1'},
});

rmSync(tmp, {recursive: true, force: true});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
