# syntax=docker/dockerfile:1
#
# Boring Cents video studio — self-contained image.
# Includes Node 22, Python (Kokoro TTS), ffmpeg and Remotion's Linux
# Chrome Headless Shell. The Kokoro model is baked in at build time so the
# container is ready to render on first boot.
#
#   docker compose up -d --build
#   → http://localhost:3210
#
FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3210 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# System packages: ffmpeg (video muxing + thumbnail fallback), Python 3
# (Kokoro TTS) and the Chromium/Remotion runtime libraries.
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl ffmpeg python3 python3-venv python3-pip \
      fonts-liberation fonts-noto-color-emoji libasound2 libatk-bridge2.0-0 libatk1.0-0 libcairo2 \
      libcups2 libdbus-1-3 libdrm2 libexpat1 libfontconfig1 libgbm1 \
      libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 \
      libpangocairo-1.0-0 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 \
      libxcursor1 libxdamage1 libxext6 libxfixes3 libxi6 libxkbcommon0 \
      libxrandr2 libxrender1 libxshmfence1 libxss1 libxtst6 \
      xdg-utils \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Node dependencies first for better layer caching.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy the app source (see .dockerignore for what is excluded).
COPY . .

# Download Remotion's Linux Chrome Headless Shell into node_modules/.remotion.
RUN node node_modules/@remotion/cli/remotion-cli.js browser ensure

# Create the Python venv (.venv-tts) and download the Kokoro ONNX model
# (~310 MB) + voices (~27 MB) into models/kokoro/.
RUN bash scripts/setup-tts.sh

# Writable runtime directories for the non-root `node` user (UID 1000).
# Named volumes in docker-compose.yml mount over these paths.
RUN mkdir -p .data/jobs out/renders public/audio/web node_modules/.cache \
 && chown -R node:node .data out public/audio/web node_modules/.cache

USER node

EXPOSE 3210

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3210) + '/api/status').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "app/server.mjs"]
