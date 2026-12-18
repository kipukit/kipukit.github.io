#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
site="$(cd "$here/.." && pwd)"
repo="$(cd "$site/.." && pwd)"
OUT="${1:-${OUT:-$repo/_site}}"
export ASTRO_TELEMETRY_DISABLED=1
mkdir -p "$OUT"

landing=0
while IFS= read -r -d '' file; do
  case "$file" in
    docs-site/* | .github/* | README.md | .* | */.*) continue ;;
  esac
  mkdir -p "$OUT/$(dirname "$file")"
  cp "$repo/$file" "$OUT/$file"
  landing=$((landing + 1))
done < <(git -C "$repo" ls-files -z)
echo "landing: copied $landing files"

(cd "$site" && npx astro build --config landing.config.mjs)
cp -r "$site/dist-landing/." "$OUT/"
node "$here/build-favicon.mjs" "$OUT"
echo "landing: pages $(cd "$site/dist-landing" && find . -name index.html | sort | tr '\n' ' ')"
