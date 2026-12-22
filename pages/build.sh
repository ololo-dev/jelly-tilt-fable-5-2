#!/bin/sh
# Builds the static copy of the game for GitHub Pages into _site/.
set -e
cd "$(dirname "$0")/.."
rm -rf _site && mkdir _site
cp -r index.html styles.css src _site/
npx --yes esbuild@0.25.12 pages/leaderboard.js --bundle --format=iife --outfile=_site/leaderboard.js \
  --alias:node:fs=./pages/node.js --alias:node:path=./pages/node.js --inject:./pages/globals.js
sed -i.bak 's#<script type="module">#<script src="leaderboard.js"></script>\n  &#' _site/index.html
rm _site/index.html.bak
grep -q 'leaderboard.js' _site/index.html
