// Follow the repository's existing isolated headless-browser QA convention.
import assert from 'node:assert/strict';
import { commandIssues } from '../scripts/lib/pack-preview.mjs';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.DIRECTORY_PLAYWRIGHT_MODULE || 'playwright');
const root=fileURLToPath(new URL('../docs/',import.meta.url));
const catalog=JSON.parse(fs.readFileSync(new URL('../mcp/catalog.json',import.meta.url),'utf8'));
const output=process.env.SEO_SCREENSHOTS || '/tmp/suede-seo-browser';
fs.mkdirSync(output,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const target=path.resolve(root,'.'+decodeURIComponent(url.pathname),url.pathname.endsWith('/')?'index.html':'');
 if(!target.startsWith(root)||!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',types[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,...(process.env.DIRECTORY_CHROMIUM?{executablePath:process.env.DIRECTORY_CHROMIUM}:{}),args:['--no-sandbox']});
const page=await browser.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 const base='http://127.0.0.1:'+server.address().port;
 await page.route('**/*', route => new URL(route.request().url()).origin===base ? route.continue() : route.abort());
 // Reproduce clipped text inside a card on a page with no horizontal scroll.
 await page.setViewportSize({width:320,height:850});
 await page.setContent('<code style="display:block;width:160px;overflow:hidden;white-space:nowrap">JasonColapietro/suede-creator-skills</code>');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 assert.match((await commandIssues(page,'code'))[0], /exceeds bounds/);
 await page.addStyleTag({content:'code { white-space:normal!important; overflow-wrap:anywhere }'});
 assert.deepEqual(await commandIssues(page,'code'),[]);
 const failures=[];
 for(const width of [320,390,1280]) {
  await page.setViewportSize({width,height:900});
  for(const path of ['/plugins.html','/guide.html','/ai-instructions/','/book/evidence-or-it-did-not-ship.html',
                     '/skills/suede-rights-passport.html','/skills/suede-release-linter.html',
                     // Unbroken repository, model and command names in collection summaries and listing leads.
                     '/directory/bria-ai/bria-skill/',
                     '/directory/nvidia/skills/',
                     '/directory/zxkane/aws-skills/',
                     '/directory/microsoft/azure-skills/azure-compute/',
                     '/directory/microsoft/azure-skills/microsoft-foundry/',
                     '/directory/nvidia/skills/tao-finetune-kumo-anomaly/',
                     '/directory/nvidia/skills/tao-run-automl/',
                     '/directory/nvidia/skills/tao-setup-nvidia-gpu-host/']) {
   const response=await page.goto(base+path);
   assert.equal(response.status(),200,path);
   await page.evaluate(()=>document.fonts.ready);
   const excess=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   if(excess>0) failures.push({path,width,excess});
   if(path.startsWith('/skills/')) {
    const commands=await commandIssues(page,'pre.install-code');
    assert.deepEqual(commands,[],path+' at '+width+'px: '+commands.join(', '));
    const image=page.locator('.hero-grid > img');
    await image.evaluate(el=>el.decode());
    const dimensions=await image.evaluate(el=>['width','height'].map(key=>Number(el.getAttribute(key))));
    const natural=await image.evaluate(el=>[el.naturalWidth,el.naturalHeight]);
    if(dimensions.some((size,i)=>size!==natural[i])) failures.push({path,width,dimensions,natural});
    const error=await image.evaluate(el=>Math.abs(el.clientHeight-el.clientWidth*el.naturalHeight/el.naturalWidth));
    if(error>1) failures.push({path,width,distortion:error});
   }
  }
 }
 assert.deepEqual(failures,[],'Keep commands, listing descriptions, book examples and preview images inside the viewport');
 for(const width of [1440,390]) {
  await page.setViewportSize({width,height:1000});
  for(const [name,url,selector,count] of [
   ['skill','/skills/suede-seo-audit.html','.seo-toolkit-gallery',6],
   ['changelog','/#changelog','.clog-item:has(img[src*="seo-toolkit/"])',1]]) {
   await page.goto(`http://127.0.0.1:${server.address().port}${url}`);
   const section=page.locator(selector);
   // New releases push the illustrated entry below the four initially shown.
   if(name==='changelog' && await section.getAttribute('hidden')!==null) {
    const toggle=page.locator('#clog-toggle');
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.ok(await section.isVisible(),'Show all must reveal the illustrated entry');
   }
   await section.scrollIntoViewIfNeeded();
   await page.evaluate(()=>document.fonts.ready);
   const images=section.locator('img[src*="seo-toolkit/"]');assert.equal(await images.count(),count);
   for(const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(el=>el.decode());
    const state=await image.evaluate(el=>({alt:el.alt,w:el.naturalWidth,h:el.naturalHeight,box:el.getBoundingClientRect().toJSON(),fit:getComputedStyle(el).objectFit}));
    assert.ok(state.alt.length>40);assert.ok(Math.abs(state.w/state.h-0.8)<0.002);
    assert.ok(Math.abs(state.box.width/state.box.height-0.8)<0.01,'artwork must not crop');
    assert.equal(state.fit,'contain');
   }
   const bounds=await section.boundingBox();
   assert.ok(bounds.x>=0 && bounds.x+bounds.width<=width+1,'artwork section escapes viewport');
   await section.scrollIntoViewIfNeeded();
   await page.waitForFunction(selector=>{ let el=document.querySelector(selector); while(el){if(Number(getComputedStyle(el).opacity)<0.99)return false;el=el.parentElement;}return true;},selector);
   await section.screenshot({animations:'disabled',path:path.join(output,`${name}-${width}.png`),style:'.nav, .skip-link, .back-top { visibility: hidden !important; }'});
  }
 }
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 const newest=page.locator('.clog-item').first();
 const status=await newest.getAttribute('data-status') || 'released';
 assert.equal(await page.locator('.clog-item[data-status="prepared"]').count(),status==='prepared'?1:0);
 assert.ok((await newest.textContent()).includes(`Version ${catalog.version}`));
 assert.ok((await page.locator('.clog-fresh').textContent()).includes(`Version ${catalog.version} ${status}`));
 assert.ok((await page.locator('#hero-shiplog').textContent()).includes(await newest.locator('.clog-title').textContent()));
 assert.deepEqual(errors,[]);
 console.log('SEO site QA passed: desktop/mobile, seven image placements, accurate release state, no artwork clipping/overflow or page errors.');
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
