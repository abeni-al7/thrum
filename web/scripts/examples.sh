#!/usr/bin/env bash
# Makes the example films from the originals on Wikimedia Commons (see public/examples/CREDITS.md).
# Usage: scripts/examples.sh <folder with the originals 1.webm, 4.webm, 9.webm>
set -euo pipefail
from="$1"; to="$(dirname "$0")/../public/examples"; mkdir -p "$to"
vp9=(-c:v libvpx-vp9 -b:v 0 -row-mt 1 -deadline good -cpu-used 2 -pix_fmt yuv420p)
# Every fourth picture of 120 a second: what an ordinary phone film of the same machine looks like.
ffmpeg -v error -y -ss 4 -t 10 -i "$from/1.webm" -vf "select=not(mod(n\,4)),scale=960:-2:flags=area" -fps_mode passthrough -crf 34 "${vp9[@]}" -c:a libopus -b:a 64k -ac 1 "$to/washing-machine.webm"
ffmpeg -v error -y -ss 10 -t 10 -i "$from/4.webm" -vf "scale=960:-2:flags=area" -crf 32 "${vp9[@]}" -an "$to/spring-table.webm"
ffmpeg -v error -y -t 8 -i "$from/9.webm" -crf 34 "${vp9[@]}" -c:a libopus -b:a 48k -ac 1 "$to/clock.webm"
for n in washing-machine spring-table clock; do
  ffmpeg -v error -i "$to/$n.webm" -frames:v 1 -vf scale=640:-2 -f image2pipe -c:v png - | cwebp -quiet -q 78 -o "$to/$n.webp" -- -
done
ls -la "$to"
