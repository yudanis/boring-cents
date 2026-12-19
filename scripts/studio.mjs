#!/usr/bin/env node
/**
 * Open Remotion Studio with an episode JSON as props.
 *
 *   node scripts/studio.mjs                                  # narrated JSON if present, else source
 *   node scripts/studio.mjs --script src/data/episode.json   # preview the silent source script
 *   node scripts/studio.mjs --port=3200                      # custom port (default 3100)
 *
 * Extra flags are forwarded to `remotion studio`.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');

if (!existsSync(cli)) {
  console.error('Remotion CLI not found. Run `npm install` first.');
  process.exit(1);
}

const args = process.argv.slice(2);
let scriptArg;
const forwarded = [];
let hasPort = false;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--script') {
    scriptArg = args[++i];
    continue;
  }
  if (a.startsWith('--script=')) {
    scriptArg = a.slice('--script='.length);
    continue;
  }
  if (a === '--port' || a.startsWith('--port=')) {
    hasPort = true;
  }
  forwarded.push(a);
}

const narrated = 'src/data/episode.narrated.json';
const fallback = 'src/data/episode.json';
const defaultScript = existsSync(path.join(root, narrated)) ? narrated : fallback;
const scriptPath = path.resolve(root, scriptArg ?? defaultScript);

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

if (!hasPort) {
  forwarded.unshift('--port=3100');
}

const tmp = mkdtempSync(path.join(tmpdir(), 'daily-motive-studio-'));
const propsPath = path.join(tmp, 'props.json');
writeFileSync(propsPath, JSON.stringify({script}));

const voiced = (script.scenes ?? []).some((scene) => scene.voiceover);
console.log(
  `Remotion Studio · ${path.relative(root, scriptPath)} · ${voiced ? 'with voiceover' : 'silent (no voiceover fields in this script)'}`,
);

const result = spawnSync(
  process.execPath,
  [cli, 'studio', 'src/index.ts', `--props=${propsPath}`, ...forwarded],
  {
    cwd: root,
    stdio: 'inherit',
    env: {...process.env, FORCE_COLOR: process.env.FORCE_COLOR ?? '1'},
  },
);

rmSync(tmp, {recursive: true, force: true});
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
