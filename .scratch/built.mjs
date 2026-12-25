import { chromium } from "playwright";
const br=await chromium.launch();
for(const w of [1280,390]){const c=await br.newContext({viewport:{width:w,height:900}});const p=await c.newPage();const bad=[];p.on("response",r=>r.status()>=400&&bad.push(r.url()));
 for(const n of ["suede-animation-tools","suede-unslop-ui"]){await p.goto(`http://localhost:8125/skills/${n}.html`);await p.waitForTimeout(900);console.log(n,w,"overflow",await p.evaluate(()=>document.documentElement.scrollWidth),bad.splice(0).join(" "));await p.screenshot({path:`out/built-${n}-${w}.png`,fullPage:true})}}
await br.close();
