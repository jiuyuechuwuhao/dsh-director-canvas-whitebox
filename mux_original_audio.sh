#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 3 ]; then
  echo "Usage: $0 <silent_mannequin_video.mp4> <source_video_with_audio.mp4> <output_with_audio.mp4>" >&2
  exit 1
fi

[[ ! -e "$3" ]] || exit 2
VIDEO_IN="$1"
AUDIO_SRC="$2"
OUT_PATH="$3"

if [ ! -f "$VIDEO_IN" ]; then
  echo "Error: video input not found: $VIDEO_IN" >&2
  exit 1
fi

if [ ! -f "$AUDIO_SRC" ]; then
  echo "Error: audio source not found: $AUDIO_SRC" >&2
  exit 1
fi

HAS_AUDIO="$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of default=noprint_wrappers=1:nokey=1 "$AUDIO_SRC" || true)"
if [ -z "$HAS_AUDIO" ]; then
  echo "Info: source video has no audio stream. Copying silent video to $OUT_PATH"
  cp "$VIDEO_IN" "$OUT_PATH"
  exit 0
fi

mkdir -p "$(dirname "$OUT_PATH")"

ffmpeg -n -v error \
  -i "$VIDEO_IN" \
  -i "$AUDIO_SRC" \
  -map 0:v:0 -map 1:a:0 \
  -c:v copy -c:a copy \
  -shortest \
  "$OUT_PATH"
