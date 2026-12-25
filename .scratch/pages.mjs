import { chromium } from "playwright";
const br=await chromium.launch();
for(const w of [1280,390]){const c=await br.newContext({viewport:{width:w,height:900}});const p=await c.newPage();
 await p.goto("http://localhost:8124/skills/suede-animation-tools.html");await p.waitForTimeout(800);console.log(w,"overflow",await p.evaluate(()=>document.documentElement.scrollWidth));await p.screenshot({path:`out/page-${w}.png`,fullPage:true});
 await p.goto("http://localhost:8124/skills/index.html");await p.waitForTimeout(500);const l=p.locator('a.row[href="./suede-animation-tools.html"]');await l.evaluate(e=>{for(let x=e;x;x=x.parentElement)if(x.tagName==="DETAILS")x.open=true;e.scrollIntoView({block:"center"})});await p.waitForTimeout(500);await p.screenshot({path:`out/catalog-${w}.png`})}
const p=await br.newPage({viewport:{width:1200,height:900}});for(const f of ["pack-map","hero","how-it-works"]){await p.goto(`http://localhost:8124/assets/readme/${f}.svg`);await p.screenshot({path:`out/${f}.png`})}
await br.close();
