set -eux
mkdir -p out/panel
npm ci --ignore-scripts
mkdir -p /tmp/pw && (cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 && npx playwright install --with-deps chromium)
SUEDE_SITE=skills node scripts/build-vercel.mjs >/dev/null
(cd dist/out && python3 -m http.server 8123 >/dev/null 2>&1 &) ; sleep 2
cat > /tmp/pw/s.cjs <<'X'
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); for (const w of [390, 1280]) { const p = await b.newPage({ viewport: { width: w, height: 900 } }); await p.goto('http://localhost:8123/skills/suede-unslop-ui.html'); await p.waitForTimeout(800); console.log(w, await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await p.locator('section', { hasText: 'Clean up a dashboard without losing anything' }).last().screenshot({ path: `/home/runner/work/suede-creator-skills/suede-creator-skills/out/panel/${w}.png` }); } await b.close(); })();
X
cp /tmp/pw/s.cjs /tmp/pw/run.cjs; (cd /tmp/pw && node -e "process.chdir('$PWD'); require('/tmp/pw/run.cjs')") | tee out/panel/log.txt
