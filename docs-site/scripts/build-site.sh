#!/usr/bin/env bash
# Assembles _site/: the landing files tracked at the repository root plus one
# documentation build per engine version.
#
# Environment:
#   ENGINE   path to a git checkout of kipukit/kipukit with its tags (required)
#   DEV_REF  engine ref built as "dev" (default: main)
#   GODOT    Godot 4.7 binary (default: godot)
#   OUT      output folder (default: <repo>/_site)
#   WORK     scratch folder for engine snapshots (default: a temporary folder)
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
site="$(cd "$here/.." && pwd)"
repo="$(cd "$site/.." && pwd)"
: "${ENGINE:?Set ENGINE to a checkout of the engine repository}"
DEV_REF="${DEV_REF:-main}"
GODOT="${GODOT:-godot}"
OUT="${OUT:-$repo/_site}"
WORK="${WORK:-$(mktemp -d)}"
export ASTRO_TELEMETRY_DISABLED=1
export XDG_CONFIG_HOME="${XDG_CONFIG_HOME:-$WORK/godotcfg}"
mkdir -p "$XDG_CONFIG_HOME" "$WORK"

resolve_ref() {
  if git -C "$ENGINE" rev-parse --verify -q "$1^{commit}" >/dev/null; then
    echo "$1"
  elif git -C "$ENGINE" rev-parse --verify -q "origin/$1^{commit}" >/dev/null; then
    echo "origin/$1"
  else
    echo "Engine ref not found: $1" >&2
    return 1
  fi
}

rm -rf "$OUT"
mkdir -p "$OUT/docs"
touch "$OUT/.nojekyll"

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

build_version() {
  local label="$1" ref="$2" display_ref="$3"
  local commit
  commit=$(git -C "$ENGINE" rev-parse "$ref^{commit}")
  local snapshot="$WORK/snapshot-$commit"
  if [ ! -d "$snapshot" ]; then
    mkdir -p "$snapshot"
    git -C "$ENGINE" archive "$ref" | tar -x -C "$snapshot"
  fi
  echo "== docs $label (ref $display_ref)"
  (
    cd "$site"
    node scripts/sync-engine.mjs --engine "$snapshot" --version "$label" --ref "$display_ref" --godot "$GODOT"
    DOCS_VERSION="$label" npx astro build
  )
  rm -rf "$OUT/docs/$label"
  cp -r "$site/dist" "$OUT/docs/$label"
}

dev_ref="$(resolve_ref "$DEV_REF")"
releases="$(node "$here/list-versions.mjs" "$ENGINE" docs/guides/README.md)"
node -e 'for (const tag of JSON.parse(process.argv[1]).skipped) console.log("skipping " + tag + ": no docs/guides")' "$releases"
latest_tag="$(node -e 'console.log(JSON.parse(process.argv[1]).latest ?? "")' "$releases")"

built_labels=()
while IFS=$'\t' read -r tag label; do
  [ -n "$tag" ] || continue
  build_version "$label" "$tag" "$tag"
  built_labels+=("$label")
done < <(node -e 'for (const r of JSON.parse(process.argv[1]).releases) console.log(r.tag + "\t" + r.label)' "$releases")

build_version dev "$dev_ref" "$DEV_REF"

latest_label="dev"
latest_ref="$dev_ref"
latest_display="$DEV_REF"
if [ -n "$latest_tag" ]; then
  latest_label="${latest_tag#v}"
  latest_ref="$latest_tag"
  latest_display="$latest_tag"
fi
build_version latest "$latest_ref" "$latest_display"

node -e '
const [out, latest, ...labels] = process.argv.slice(1);
const versions = [{ label: "latest" }, { label: "dev" }, ...labels.map((label) => ({ label }))];
require("node:fs").writeFileSync(out + "/docs/versions.json", JSON.stringify({ latest, versions }, null, 2) + "\n");
' "$OUT" "$latest_label" "${built_labels[@]}"

cat > "$OUT/docs/index.html" <<'HTML'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Kipukit documentation</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=/docs/latest/">
<link rel="canonical" href="https://kipukit.github.io/docs/latest/">
<script>location.replace("/docs/latest/" + location.hash);</script>
</head>
<body>
<p><a href="/docs/latest/">Open the latest Kipukit documentation</a>.</p>
</body>
</html>
HTML

echo "built $OUT (latest = $latest_label)"
