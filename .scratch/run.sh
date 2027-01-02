set -eux
rm -rf out; mkdir -p out/ugc out/pages out/home ~/.fonts; cp .scratch/fonts/* ~/.fonts/; fc-cache -f
npm ci --ignore-scripts & 
(mkdir -p /tmp/pw && cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 && npx playwright install --with-deps chromium) & wait
export NODE_PATH=/tmp/pw/node_modules
node scripts/render-social-card.mjs 2>&1 | tail -3
(node scripts/pack-ship.mjs prepare || true) 2>&1 | tail -60 | tee out/prepare.txt
node scripts/build-book-pdf.mjs 2>&1 | tail -3
(node scripts/validate-skill-pack.mjs --strict || true) 2>&1 | tail -30 | tee out/validate.txt
SUEDE_PREVIEW_DIR=$PWD/out/pages node scripts/pack-ship.mjs preview suede-ugc suede-storytelling suede-viral-formats suede-content-factory suede-camera-tricks 2>&1 | tail -12 | tee out/preview.txt || true
(cd .scratch/ugc && python3 -m http.server 8124 >/dev/null 2>&1 &); sleep 1
cat > /tmp/pw/r.cjs <<'X'
const { chromium } = require('playwright'); const O=process.env.OUT;
(async()=>{const b=await chromium.launch();
for(const d of ['sample','stress']){const p=await b.newPage({viewport:{width:1080,height:1350}});await p.goto('http://localhost:8124/'+d+'/guide.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);
console.log(d,JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.main')].map(m=>[m.clientHeight,m.scrollHeight]))));const n=await p.locator('.page').count();for(let i=0;i<n;i++)await p.locator('.page').nth(i).screenshot({path:`${O}/ugc/${d}-${i+1}.png`})}
await b.close()})();
X
(cd /tmp/pw && OUT=$OLDPWD/out node r.cjs) | tee out/log.txt
git status --short | grep -v '^?? out' | head -60 > out/changed.txt
