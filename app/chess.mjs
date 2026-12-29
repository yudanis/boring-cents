import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const parseScript = path.join(appDir, 'chess_parse.py');
const vendorDir = path.join(appDir, 'vendor');

/** Parse chess moves + descriptions from a prompt using vendored python-chess. */
export function extractChessFromPrompt(text) {
  const source = String(text ?? '').trim();
  if (!source) return null;
  try {
    const python = process.env.PYTHON_BIN || 'python3';
    const result = spawnSync(python, [parseScript], {
      input: JSON.stringify({text: source}),
      encoding: 'utf8',
      timeout: 15000,
      env: {
        ...process.env,
        PYTHONPATH: `${vendorDir}${path.delimiter}${process.env.PYTHONPATH || ''}`,
      },
    });
    if (result.error || result.status !== 0) return null;
    const data = JSON.parse(result.stdout || '{}');
    if (!Array.isArray(data.plies) || data.plies.length < 3) return null;
    return data;
  } catch {
    return null;
  }
}
