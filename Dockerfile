FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /studio
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates ffmpeg fonts-dejavu-core libgomp1 python3-venv && \
    rm -rf /var/lib/apt/lists/*
ENV PATH="/opt/voice/bin:${PATH}"

FROM base AS voice
RUN python3 -m venv /opt/voice && python -m pip install --no-cache-dir kokoro-onnx==0.6.1 onnx==1.24.0
COPY scripts/voice_setup.py scripts/
RUN python scripts/voice_setup.py && rm .voices/kokoro-v1.0.onnx

FROM base AS build
COPY --from=oven/bun:1.4.5 /usr/local/bin/bun /usr/local/bin/bun
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /studio/node_modules node_modules
COPY --from=build --chown=node:node /studio/.next .next
COPY --from=build /studio/public public
COPY --from=voice /opt/voice /opt/voice
COPY --from=voice /studio/.voices .voices
COPY scripts/narrate.py scripts/
COPY next.config.mjs package.json ./
RUN mkdir .films && chown node:node .films
USER node
EXPOSE 3000
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0"]
