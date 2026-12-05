#!/usr/bin/env bash
# data/textures/* (Solar System Scope 2K) → public/textures/<id>.jpg|png, 1024 px wide.
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=data/textures
OUT=public/textures
mkdir -p "$OUT"

convert() {
  local id=$1 src=$2 fmt=$3
  if [[ ! -f "$SRC/$src" ]]; then
    echo "warning: $SRC/$src missing, skipping $id" >&2
    return 0
  fi
  if [[ $fmt == png ]]; then
    sips -s format png --resampleWidth 1024 "$SRC/$src" --out "$OUT/$id.png" >/dev/null
  else
    sips -s format jpeg -s formatOptions 80 --resampleWidth 1024 "$SRC/$src" --out "$OUT/$id.jpg" >/dev/null
  fi
  echo "$id ← $src"
}

convert sun 2k_sun.jpg jpg
convert mercury 2k_mercury.jpg jpg
convert venus 2k_venus_atmosphere.jpg jpg
convert earth 2k_earth_daymap.jpg jpg
convert moon 2k_moon.jpg jpg
convert mars 2k_mars.jpg jpg
convert jupiter 2k_jupiter.jpg jpg
convert saturn 2k_saturn.jpg jpg
convert uranus 2k_uranus.jpg jpg
convert neptune 2k_neptune.jpg jpg
convert saturn-ring 2k_saturn_ring_alpha.png png
