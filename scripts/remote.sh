#!/usr/bin/env bash
# Runs once inside the private Daytona worker. No request text is passed to the shell.
set -euo pipefail
umask 077
cd /tmp/codyssey
phase() {
  printf '%s\n' "$1" > phase.tmp
  mv -f phase.tmp phase.txt
}
finish() {
  local result=$?
  rm -f request.json || true
  if ((result)); then phase "error:$(cat phase.txt)"; fi
}
trap finish EXIT
trap 'exit 1' HUP INT TERM
phase "Preparing the render environment"
exec >setup.log 2>&1
export NEXT_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 DEBIAN_FRONTEND=noninteractive
mkdir -p .runtime/bin
export PATH="$PWD/.runtime/bin:$PATH"
case "$(uname -m)" in
  x86_64) arch=x64 ;;
  aarch64) arch=arm64 ;;
  *) exit 1 ;;
esac

# The default snapshot has Node, npm, Git and uv, but Bun may be an older version.
# Keep installations private to this worker. No system package updates are needed.
if ! command -v git >/dev/null; then
  if [[ "$(id -u)" = 0 ]]; then apt=(apt-get); else apt=(sudo -n apt-get); fi
  "${apt[@]}" update -qq
  "${apt[@]}" install -y --no-install-recommends git
fi
git --version
install_tool() {
  npm install --prefix .runtime --no-save --ignore-scripts --no-audit --no-fund --package-lock=false "$@"
}
packages=()
if [[ "$(bun --version 2>/dev/null || true)" != 1.4.5 ]]; then
  packages+=("@oven/bun-linux-$arch@1.4.5")
fi
if ! command -v ffprobe >/dev/null; then
  packages+=("@ffprobe-installer/linux-$arch@5.2.0")
fi
if ((${#packages[@]})); then install_tool "${packages[@]}"; fi
for tool in "@oven/bun-linux-$arch/bin/bun" "@ffprobe-installer/linux-$arch/ffprobe"; do
  file="$PWD/.runtime/node_modules/$tool"
  if [[ -f "$file" ]]; then
    chmod u+x "$file"
    ln -sf "$file" ".runtime/bin/${tool##*/}"
  fi
done
[[ "$(bun --version)" = 1.4.5 ]]
ffprobe -version
phase "Installing the video tools"
bun install --frozen-lockfile --production --ignore-scripts

phase "Installing the speech engine"
if command -v uv >/dev/null; then
  uv venv --python 3.12 .runtime/voice
  pip_install=(uv pip install --python "$PWD/.runtime/voice/bin/python" --no-cache)
else
  python3 -m venv .runtime/voice
  pip_install=("$PWD/.runtime/voice/bin/python" -m pip install --no-cache-dir)
fi
export PYTHON="$PWD/.runtime/voice/bin/python"
export PATH="$PWD/.runtime/voice/bin:$PATH"
voice=(kokoro-onnx==0.6.1 onnx==1.24.0)
if ! ffmpeg -hide_banner -encoders 2>/dev/null | grep -w libx264 >/dev/null; then
  voice+=(imageio-ffmpeg==0.6.0)
fi
"${pip_install[@]}" "${voice[@]}"
if ((${#voice[@]} > 2)); then
  encoder=$("$PYTHON" -c 'from imageio_ffmpeg import get_ffmpeg_exe; print(get_ffmpeg_exe())')
  ln -sf "$encoder" .runtime/bin/ffmpeg
fi
ffmpeg -hide_banner -encoders | grep -w libx264 >/dev/null
# NAPI Canvas reads ~/.fonts even on stripped-down snapshots without fontconfig.
check_fonts() {
  bun -e 'import {GlobalFonts} from "@napi-rs/canvas"; if (!["DejaVu Sans","DejaVu Sans Mono"].every(name => GlobalFonts.has(name))) process.exit(1)'
}
phase "Checking renderer fonts"
if ! check_fonts; then
  "${pip_install[@]}" --no-deps matplotlib==3.10.8
  mkdir -p "$HOME/.fonts"
  cp .runtime/voice/lib/python*/site-packages/matplotlib/mpl-data/fonts/ttf/DejaVuSans*.ttf "$HOME/.fonts/"
  check_fonts
fi
phase "Preparing the narrator"
"$PYTHON" scripts/voice_setup.py
rm -f .voices/kokoro-v1.0.onnx
test -s .voices/timed.onnx
phase "Starting the walkthrough"
# Only the worker reads the credentials file. Keep its output out of the setup log.
bun scripts/remote.ts >/dev/null 2>&1
