#!/bin/sh
# usage: sh build.sh <film folder name>   (e.g. 1-swiss) — renders picture, mix and the final mp4
set -e
LIB=/root/lemo-opuscar
HERE=$(cd "$(dirname "$0")" && pwd); F="$HERE/$1"; N=$(basename "$F")
export LIB PATH="${FFMPEG_DIR:+$FFMPEG_DIR:}$PATH"
cd "$LIB"
node core/render/events.mjs "$F" --size 1080x1920
node core/render/video.mjs "$F" --fps 24 --workers 4 --size 1080x1920 --out "$F/out/video.mp4"
"$LIB/.venv/bin/python" "$HERE/mix.py" "$F"
sh core/render/mux.sh "$F/out/video.mp4" "$F/out/mix.wav" "$F/$N.mp4" 24 ${GRAIN:-0}
