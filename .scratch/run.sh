set -eux
rm -rf out; mkdir -p out/pages ~/.fonts; cp .scratch/fonts/* ~/.fonts/; fc-cache -f
npm ci --ignore-scripts &
(mkdir -p /tmp/pw && cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 && npx playwright install --with-deps chromium) & wait
export NODE_PATH=/tmp/pw/node_modules
node scripts/render-social-card.mjs 2>&1 | tail -3
(node scripts/pack-ship.mjs prepare || true) 2>&1 | tail -60 | tee out/prepare.txt
node scripts/build-book-pdf.mjs 2>&1 | tail -3
(node scripts/generate-sitemap.mjs; node scripts/validate-skill-pack.mjs --strict || true) 2>&1 | tail -30 | tee out/validate.txt
SUEDE_PREVIEW_DIR=$PWD/out/pages node scripts/pack-ship.mjs preview suede-phone-fixes suede-improve-animations suede-animation-vocabulary suede-ui-research suede-pick-a-ui-library suede-learn-my-taste suede-find-me-a-prompt 2>&1 | tail -12 | tee out/preview.txt || true
rm -rf node_modules
git status --short | grep -v '^?? out' | head -60 > out/changed.txt
