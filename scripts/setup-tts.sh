#!/usr/bin/env bash
# One-time setup for local neural narration (Kokoro-82M, Apache-2.0).
# Creates .venv-tts/ and downloads the ~340 MB ONNX model into models/kokoro/.
set -euo pipefail

cd "$(dirname "$0")/.."

PYTHON_BIN="${PYTHON_BIN:-python3}"
if ! command -v uv >/dev/null 2>&1; then
  echo "uv not found — falling back to python -m venv + pip (slower)."
  "$PYTHON_BIN" -m venv .venv-tts
  .venv-tts/bin/python -m pip install --upgrade pip >/dev/null
  .venv-tts/bin/python -m pip install "kokoro-onnx==0.6.1"
else
  uv venv .venv-tts --python "$PYTHON_BIN"
  uv pip install --python .venv-tts/bin/python "kokoro-onnx==0.6.1"
fi

mkdir -p models/kokoro
BASE="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"

if [ ! -f models/kokoro/kokoro-v1.0.onnx ]; then
  echo "Downloading Kokoro model (~310 MB)…"
  curl -L --fail --show-error -o models/kokoro/kokoro-v1.0.onnx "$BASE/kokoro-v1.0.onnx"
fi
if [ ! -f models/kokoro/voices-v1.0.bin ]; then
  echo "Downloading Kokoro voices (~27 MB)…"
  curl -L --fail --show-error -o models/kokoro/voices-v1.0.bin "$BASE/voices-v1.0.bin"
fi

.venv-tts/bin/python -c "import kokoro_onnx; print('Kokoro TTS ready.')"
echo "Now run: npm run narrate && npm run render:narrated"
