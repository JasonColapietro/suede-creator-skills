set -eux
mkdir -p out/ugc out/cam ~/.fonts; cp .scratch/fonts/* ~/.fonts/; fc-cache -f
mkdir -p /tmp/pw && (cd /tmp/pw && npm init -y >/dev/null && npm install --ignore-scripts playwright@1.57.0 three@0.170.0 && npx playwright install --with-deps chromium)
mkdir -p /tmp/www; cp -r .scratch/ugc .scratch/cam /tmp/www/; ln -s /tmp/pw/node_modules /tmp/www/node_modules
(cd /tmp/www && python3 -m http.server 8124 >/dev/null 2>&1 &); sleep 2
cat > /tmp/pw/r.cjs <<'X'
const { chromium } = require('playwright'); const O=process.env.OUT;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const d of ['sample','stress','bread','hiring']){const p=await b.newPage({viewport:{width:1080,height:1350}});await p.goto('http://localhost:8124/ugc/'+d+'/guide.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
 const r=await p.evaluate(()=>[...document.querySelectorAll('.page')].map((e,i)=>{const m=e.querySelector('.main');return [i+1,m.clientHeight,m.scrollHeight,Math.round([...m.children].reduce((a,c)=>a+c.getBoundingClientRect().height,0)+40*(m.children.length-1)+64),e.scrollWidth]}));console.log(d,JSON.stringify(r),await p.evaluate(()=>[...document.fonts].filter(f=>f.status=='loaded').map(f=>f.family).join()));
 const n=r.length;for(let i=0;i<n;i++)await p.locator('.page').nth(i).screenshot({path:`${O}/ugc/${d}-${i+1}.png`});await p.close()}
for(const s of ['plain','trusted','heavy','room','table','skilled','alone','home','near','noticed']){const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>console.log(s,String(e)));await p.goto('http://localhost:8124/cam/?s='+s);await p.waitForFunction(()=>document.title=='ready',null,{timeout:30000}).catch(()=>console.log('fail',s));await p.screenshot({path:`${O}/cam/${s}.png`});await p.close()}
await b.close()})();
X
(cd /tmp/pw && OUT=/home/runner/work/suede-creator-skills/suede-creator-skills/out node r.cjs) | tee out/log.txt
