#!/bin/sh
# Prepare the public copy of a verified five-minute replay.
set -eu
src=.films/replay/Kubernetes
out=public/media/rollout
test -s "$src.mp4"
test -s "$src.vtt"
test -s "$src.json"
test -s "$src.jpg"
mkdir -p public/media
ffmpeg -v error -nostdin -xerror -y -i "$src.mp4" -map 0:v:0 -map 0:a:0 -map 0:s:0 \
  -vf scale=1280:720:flags=lanczos -c:v libx264 -preset veryfast -threads 6 -crf 25 \
  -c:a aac -b:a 96k -c:s copy -map_chapters 0 -movflags +faststart "$out.mp4"
for ext in vtt json jpg; do cp "$src.$ext" "$out.$ext"; done
