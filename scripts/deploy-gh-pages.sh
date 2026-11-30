#!/usr/bin/env bash
# Build FoundyCanvas and publish dist/ to the gh-pages branch (GitHub Pages).
# The build uses relative paths, so it works under /<repo>/ without extra config.
# Usage: npm run deploy:gh-pages
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
REMOTE="$(git config --get remote.origin.url)"
REV="$(git rev-parse --short HEAD)"

npm run typecheck
npm test
npm run build

touch dist/.nojekyll
TMP="$(mktemp -d)"
cp -R dist/. "$TMP/"
cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$ROOT" config user.name)" -c user.email="$(git -C "$ROOT" config user.email)" \
  commit -q -m "Deploy FoundyCanvas (${REV})"
# gh-pages only ever holds build output, so it is replaced on every deploy.
git push -q -f "$REMOTE" gh-pages
cd "$ROOT"
rm -rf "$TMP"
echo "Published ${REV} to the gh-pages branch."
