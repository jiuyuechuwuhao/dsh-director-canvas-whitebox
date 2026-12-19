#!/usr/bin/env python3
"""
Inspect a source video for the video-to-mannequin workflow.

Outputs:
  - JSON metadata summary (resolution, aspect ratio, fps, exact duration, ceil target duration, audio info)
  - Contact sheet image (default 1fps or 2fps) for fast timeline/pose/subtitle/prop inspection
"""

import argparse
import json
import math
import os
import subprocess
import sys
from fractions import Fraction


def run_ffprobe(video_path: str) -> dict:
    cmd = [
        "ffprobe",
        "-v", "error",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        video_path,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def detect_standard_ratio(width: int, height: int) -> str:
    ratio = width / height
    candidates = {
        "16:9": 16 / 9,
        "9:16": 9 / 16,
        "1:1": 1.0,
        "4:3": 4 / 3,
        "3:4": 3 / 4,
        "21:9": 21 / 9,
    }
    best_name = min(candidates, key=lambda k: abs(candidates[k] - ratio))
    if abs(candidates[best_name] - ratio) < 0.08:
        return best_name
    return f"{width}:{height}"


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect source video and generate contact sheet.")
    parser.add_argument("video", help="Path to source video file")
    parser.add_argument("--out", default="./inspect_out", help="Output directory for contact sheet and metadata")
    parser.add_argument("--fps", type=float, default=None, help="Sampling FPS for contact sheet (default: auto)")
    args = parser.parse_args()

    if not os.path.isfile(args.video):
        print(f"Error: file not found: {args.video}", file=sys.stderr)
        sys.exit(1)

    os.makedirs(args.out, exist_ok=True)
    probe = run_ffprobe(args.video)

    v_stream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "audio"), None)
    if not v_stream:
        print("Error: no video stream found", file=sys.stderr)
        sys.exit(1)

    width = int(v_stream["width"])
    height = int(v_stream["height"])
    duration = float(probe.get("format", {}).get("duration") or v_stream.get("duration") or 0.0)
    target_duration = max(4, math.ceil(duration))
    fps_val = float(Fraction(v_stream.get("r_frame_rate", "24/1")))
    aspect_ratio = detect_standard_ratio(width, height)

    sample_fps = args.fps if args.fps else (2.0 if duration <= 12.0 else 1.0)
    total_samples = max(1, math.ceil(duration * sample_fps))
    cols = 5 if total_samples >= 5 else total_samples
    rows = math.ceil(total_samples / cols)
    tile_w = 240 if width < height else 320

    contact_path = os.path.join(args.out, "contact_sheet.png")
    ffmpeg_cmd = [
        "ffmpeg", "-y",
        "-i", args.video,
        "-vf", f"fps={sample_fps},scale={tile_w}:-1,tile={cols}x{rows}",
        "-frames:v", "1",
        contact_path,
    ]
    subprocess.run(ffmpeg_cmd, capture_output=True, text=True, check=True)

    summary = {
        "source_path": os.path.abspath(args.video),
        "width": width,
        "height": height,
        "aspect_ratio": aspect_ratio,
        "fps": round(fps_val, 3),
        "source_duration_sec": round(duration, 3),
        "recommended_target_duration_sec": math.ceil(duration),
        "upstream_generation_duration_sec": target_duration,
        "tail_hold_window": f"{duration:.2f}-{target_duration:.2f}s" if target_duration > duration else "exact",
        "has_audio": a_stream is not None,
        "audio_codec": a_stream.get("codec_name") if a_stream else None,
        "audio_sample_rate": a_stream.get("sample_rate") if a_stream else None,
        "contact_sheet": os.path.abspath(contact_path),
        "contact_sheet_fps": sample_fps,
        "contact_sheet_grid": f"{cols}x{rows}",
    }

    meta_path = os.path.join(args.out, "metadata.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)

    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
