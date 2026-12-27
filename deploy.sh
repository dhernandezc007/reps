#!/bin/sh
# Tests, builds, and puts the app online. Run with: npm run deploy
# The live site is the gh-pages branch, which holds only the built files.
set -e
cd "$(dirname "$0")"
npm test
npm run build
url=$(git remote get-url origin)
out=$(mktemp -d)
cp -R dist/. "$out"
cd "$out"
git init -q -b gh-pages
git add -A
git commit -q -m "Publish the app"
git push -f "$url" gh-pages
