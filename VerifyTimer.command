#!/bin/bash
# Exercise an isolated copy. No deployment or changes to the current checkout.
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  set +u
  source "$HOME/.nvm/nvm.sh"
  set -u
fi
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/src"
cp package.json package-lock.json postcss.config.js tailwind.config.js "$work/"
cp -R public tests "$work/"
for file in src/*; do
  if [[ "$file" != src/secrets.js ]]; then cp -R "$file" "$work/src/"; fi
done
cd "$work"
export CI=true
npm ci --no-fund --no-audit
./node_modules/.bin/playwright install chromium firefox webkit
TZ=Asia/Karachi npm run verify
TZ=America/New_York npm test -- --watchAll=false --watchman=false --runInBand
echo "Timer verification passed. Nothing was published."
