import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = new URL("../", import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, root), "utf8");
const policy = JSON.parse(read("directory/editorial/alternative-page-policy.json"));
const routes = JSON.parse(read("vercel.json")).redirects;
const sitemap = new Set([...read("docs/directory-sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
const source = (id) => "https://skills.suedeai.ai/directory/" + id + "/";
const canonical = (id) => "https://suedeai.directory/" + id + "/";
const html = (id) => read("docs/directory/" + id + "/index.html");

test("each retired comparison is consolidated into the exact original listing, not a generic hub", () => {
  for (const id of policy.retired) {
    const old = html(id + "/alternatives"), parent = html(id);
    const rules = routes.filter(r => r.source === "/" + id + "/alternatives/");
    assert.deepEqual(rules, [{ source:"/"+id+"/alternatives/", destination:"/"+id+"/", permanent:true, has:[{type:"host",value:"suedeai.directory"}] }], id);
    assert.ok(old.includes('name="robots" content="noindex, follow"'), id);
    assert.ok(old.includes('rel="canonical" href="'+canonical(id)+'"'), id);
    assert.ok(old.includes('content="0; url='+canonical(id)+'#alternatives"'), id);
    assert.ok(parent.includes('rel="canonical" href="'+canonical(id)+'"'), id);
    assert.doesNotMatch(parent.match(/<meta name="robots" content="[^"]+"/)?.[0] || "", /noindex/i, id);
    assert.ok(parent.includes('id="alternatives"'), id);
    assert.ok(parent.includes('id="alternatives-table"'), id);
    assert.ok(parent.includes('class="compare-subject"'), id);
    assert.ok(parent.includes('id="badge"'), id);
    assert.ok(sitemap.has(source(id)), id);
    assert.ok(!sitemap.has(source(id+"/alternatives")), id);
    assert.equal((parent.match(/"@type": "FAQPage"/g)||[]).length,1,id);
  }
});

test("retained comparisons remain independent canonical/indexable pages", () => {
  for (const id of policy.standalone) {
    const page=html(id+"/alternatives");
    assert.ok(page.includes('rel="canonical" href="'+canonical(id+"/alternatives")+'"'),id);
    assert.doesNotMatch(page.match(/<meta name="robots" content="[^"]+"/)?.[0]||"",/noindex/i,id);
    assert.ok(sitemap.has(source(id+"/alternatives")),id);
    assert.ok(!routes.some(r=>r.source==="/"+id+"/alternatives/"),id);
  }
});

test("crawlable internal links bypass every retired alternative URL", () => {
  const retired=new Set(policy.retired.map(id=>"/directory/"+id+"/alternatives/"));
  const visit=(dir)=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,e.name);
    if(e.isDirectory()) visit(file);
    else if(e.name==="index.html"){
      const h=fs.readFileSync(file,"utf8");
      if(h.includes('name="robots" content="noindex, follow"'))continue;
      const rel=path.relative(root.pathname,file).replace(/index\.html$/,"").replace(/^docs\//,"");
      const base=new URL("https://skills.suedeai.ai/"+rel);
      for(const m of h.matchAll(/href="([^"]+)"/g)){
        let u;try{u=new URL(m[1],base)}catch{continue}
        const route=u.origin==="https://skills.suedeai.ai"?u.pathname:u.origin==="https://suedeai.directory"?"/directory"+u.pathname:null;
        assert.ok(!retired.has(route),rel+" links to "+route);
      }
    }
  }};
  visit(new URL("docs/directory/",root).pathname);
});

test("RSS remains crawlable and usable but not a duplicate search result", () => {
  const feed = JSON.parse(read("vercel.json")).headers.find(r => r.source === "/feed.xml");
  assert.deepEqual(feed, {source:"/feed.xml",has:[{type:"host",value:"suedeai.directory"}],headers:[{key:"X-Robots-Tag",value:"noindex"}]});
  assert.ok(read("docs/directory/feed.xml").includes("<rss"));
  assert.ok(!sitemap.has("https://skills.suedeai.ai/directory/feed.xml"));
});
