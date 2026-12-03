import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const site=path.resolve(process.env.SKILLS_SCHEMA_ROOT || 'docs');
const host='https://skills.suedeai.ai';
const read=p=>readFileSync(path.join(site,p),'utf8');
const docs=html=>[...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m=>JSON.parse(m[1])).flatMap(n=>n['@graph']||[n]);
const canon=html=>html.match(/<link rel="canonical" href="([^"]+)"/)[1];
test('Open GEO page identifies the published source, license and release',()=>{
 const html=read('open-geo/index.html'),url=canon(html),nodes=docs(html);
 const page=nodes.find(n=>n['@type']==='WebPage'),source=nodes.find(n=>n['@type']==='SoftwareSourceCode');
 assert.ok(page&&source,'WebPage and SoftwareSourceCode'); assert.equal(page['@id'],url+'#webpage'); assert.equal(page.mainEntity['@id'],source['@id']); assert.equal(source.mainEntityOfPage['@id'],page['@id']);
 assert.equal(source.codeRepository,'https://github.com/JasonColapietro/open-geo'); assert.ok(html.includes('href="'+source.codeRepository+'/releases/tag/v'+source.version+'"')); assert.ok(html.includes('href="'+source.license+'"')); assert.equal(page.isPartOf['@id'],host+'/#website'); assert.ok(docs(read('index.html')).some(n=>n['@id']===page.isPartOf['@id']));
});
test('each blog post declares a distinct visible, local article image that resolves',()=>{
 const files=readdirSync(path.join(site,'blog')).filter(n=>n.endsWith('.html')&&n!=='index.html'); assert.ok(files.length);
 const ids=[],images=new Set();
 for(const file of files){
  const html=read('blog/'+file),url=canon(html),post=docs(html).find(n=>n['@type']==='BlogPosting'); assert.ok(post,file); assert.equal(post['@id'],url+'#article');
  assert.equal(typeof post.image,'string',file+' representative article image'); const image=new URL(post.image); assert.equal(image.origin,host); assert.match(html,new RegExp('src="'+image.pathname.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'" alt="[^"]+"')); assert.ok(html.includes('property="og:image" content="'+image+'"')); assert.ok(html.includes('name="twitter:image" content="'+image+'"'));
  const png=readFileSync(path.join(site,image.pathname)); assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a'); assert.ok(png.readUInt32BE(16)>=1200); assert.ok(png.readUInt32BE(20)>0); ids.push(post['@id']); images.add(post.image);
 }
 assert.equal(images.size,ids.length); const html=read('blog/index.html'),blog=docs(html).find(n=>n['@type']==='Blog'); assert.deepEqual(blog.blogPost.map(n=>Object.keys(n)),ids.map(()=>['@id'])); assert.deepEqual(blog.blogPost.map(n=>n['@id']).sort(),ids.sort());
});
test('audit examples do not turn recommended properties or optional FAQ markup into errors',()=>{
 const md=readFileSync('skills/suede-seo-audit/references/schema-templates.md','utf8');
 assert.doesNotMatch(md,/`Article\.dateModified` is a required property/); assert.match(md,/no required Article properties/i);
 assert.doesNotMatch(read('skills/suede-seo-audit.html'),/no FAQPage schema/i);
});
