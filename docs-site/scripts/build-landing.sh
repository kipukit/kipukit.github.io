#!/usr/bin/env bash
# Puts the landing page into a site folder: the static files tracked at the
# repository root (css/, js/, assets/, brand/, art/) copied as they are, plus the
# pages docs-site/landing.config.mjs renders, one per language (/ and /<locale>/).
# Needs no engine checkout, so it also serves to preview the landing alone.
#
# Usage: build-landing.sh [OUT]   (default: <repo>/_site; existing files are kept)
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
echo "landing: pages $(cd "$site/dist-landing" && find . -name index.html | sort | tr '\n' ' ')"
