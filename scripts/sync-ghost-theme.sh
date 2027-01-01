#!/usr/bin/env bash
# Refresh the local Ghost instance with this repo's theme:
# bump every CSS @import cache-bust, validate, zip, rsync into Ghost, restart.
set -euo pipefail

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DEST=/home/mrjohn/Work/tries/2026-11-02-campfire-ghost-integration/ghost/content/themes/ghost-writebook-theme
CONTAINER=${GHOST_CONTAINER:-campfire-ghost}
SITE=${GHOST_SITE:-http://ghost.localhost/}

cd "$REPO"

next_version=$(grep -oE '\?v=[0-9]+' theme/assets/built/screen.css | grep -oE '[0-9]+' | sort -nr | head -1)
next_version=$((next_version + 1))
sed -i "s/?v=[0-9]*/?v=${next_version}/g" theme/assets/built/screen.css
echo "bumped CSS @import versions to ?v=${next_version}"

house fix >/dev/null 2>&1 || true
house check
(cd theme && npx --yes gscan@latest . | tail -5)

rm -f ghost-writebook-theme.zip
(cd theme && zip -qr ../ghost-writebook-theme.zip . -x 'README.md' -x 'screenshots/*')

rsync -a --delete --exclude 'README.md' --exclude 'screenshots/' theme/ "$DEST/"
docker restart "$CONTAINER" >/dev/null

for _ in $(seq 1 40); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "$SITE" || true)
  [ "$code" = "200" ] && break
  sleep 0.5
done
echo "ghost: ${code:-000}"
curl -sS "$SITE" | grep -oE 'screen\.css\?v=[A-Za-z0-9_-]+' | head -1
