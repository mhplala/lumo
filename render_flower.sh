#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "=== Remotion 花字渲染 ==="

# Per-run temp dir so concurrent invocations don't clobber each other;
# cleaned up on exit (success or failure).
TMPDIR_FLOWER="$(mktemp -d -t flower_render.XXXXXXXX)"
trap 'rm -rf "$TMPDIR_FLOWER"' EXIT

# Step 1: Pre-cut & join clips
# CLIPS source, in priority order:
#   1. editor_clips.json (written by Lumo Editor — text-first flow)
#   2. CLIPS env var (caller override)
#   3. Legacy hardcoded demo list
echo "[1/4] Cutting & joining clips..."
if [ -f editor_clips.json ]; then
  CLIPS="$(python3 <<'PYEOF'
import json
with open("editor_clips.json", encoding="utf-8") as f:
    d = json.load(f)
clips = d if isinstance(d, list) else d.get("clips", [])
pairs = []
for c in clips:
    s = int(round(float(c["start"])))
    e = int(round(float(c.get("end", s + c.get("duration", 1)))))
    pairs.append(f"{s},{max(1, e - s)}")
print(" ".join(pairs))
PYEOF
)"
  echo "  -> using $(echo "$CLIPS" | wc -w | tr -d ' ') clips from editor_clips.json"
fi
CLIPS="${CLIPS:-998,4 28,3 167,4 1150,4 500,3 1013,3 1533,4 1537,3 1687,4 1696,3 1704,4 1756,5}"
IDX=0
for pair in $CLIPS; do
  IFS=',' read -r START DUR <<< "$pair"
  ffmpeg -y -ss "$START" -i live_room_video.mp4 -t "$DUR" \
    -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" \
    -c:v libx264 -preset ultrafast -crf 18 -an \
    "$TMPDIR_FLOWER/seg_$(printf '%03d' $IDX).mp4" 2>/dev/null
  IDX=$((IDX + 1))
done

CONCAT_LIST="$TMPDIR_FLOWER/concat.txt"
: > "$CONCAT_LIST"
for i in $(seq 0 $((IDX-1))); do
  printf "file '%s/seg_%03d.mp4'\n" "$TMPDIR_FLOWER" "$i" >> "$CONCAT_LIST"
done
ffmpeg -y -f concat -safe 0 -i "$CONCAT_LIST" -c copy flower_joined.mp4 2>/dev/null
echo "  -> flower_joined.mp4 ($(ffprobe -v quiet -show_entries format=duration -of csv=p=0 flower_joined.mp4)s)"

# Step 2: Copy video to Remotion public dir BEFORE generating props
# so generate_props.py sees it and writes the correct videoSrc in one shot
# (no more "write empty, patch later" dance).
echo "[2/4] Preparing for Remotion render..."
mkdir -p flower-text/public
cp flower_joined.mp4 flower-text/public/flower_joined.mp4

# Step 3: Generate props (videoSrc is now resolved from disk)
echo "[3/4] Generating props.json..."
python3 generate_props.py

# Step 4: Render
echo "[4/4] Rendering with Remotion..."
cd flower-text
npx remotion render FlowerTextVideo \
  --props='../props.json' \
  --output='../output_flower.mp4' \
  --codec=h264
cd ..

DUR=$(ffprobe -v quiet -show_entries format=duration -of csv=p=0 output_flower.mp4)
SIZE=$(ffprobe -v quiet -show_entries format=size -of csv=p=0 output_flower.mp4)
SIZE_MB=$(python3 -c "print(f'{int(${SIZE})/1024/1024:.1f}')")

echo ""
echo "=== Done ==="
echo "Output: output_flower.mp4"
echo "Duration: ${DUR}s"
echo "Size: ${SIZE_MB}MB"
echo "========================="
