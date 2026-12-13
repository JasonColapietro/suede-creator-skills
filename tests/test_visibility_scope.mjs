import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const script = readFileSync('docs/assets/visibility-scope.js', 'utf8');
const destination = 'https://suedeai.agency/assessment?utm_source=skills.suedeai.ai&utm_medium=referral&utm_campaign=visibility-scope&utm_content=hero';
test('third hero action links directly to the attributed SEO intake', () => {
  const html = readFileSync('docs/index.html', 'utf8');
  const hero = html.match(/<div id="hero-ctas"[\s\S]*?<\/div>/)[0];
  const actions = [...hero.matchAll(/<a id="([^"]+)" href="([^"]+)"/g)];
  assert.deepEqual(actions.map(a => a[1]), ['hero-cta-star', 'hero-cta-secondary', 'hero-cta-scope']);
  assert.equal(actions[2][2].replaceAll('&amp;', '&'), destination);
});
test('only a hero activation marks the intake URL; QA and right clicks do not', () => {
  for (const search of ['', '?qa=1']) {
    const handlers = {};
    const link = { href: destination, addEventListener: (name, fn) => { handlers[name] = fn; } };
    const window = { location: { search } };
    const document = { getElementById: () => link };
    const context = { window, document, URL, URLSearchParams };
    vm.runInNewContext(script, context); vm.runInNewContext(script, context);
    assert.equal(new URL(link.href).searchParams.has('scope_click'), false);
    handlers.click?.({ button: 2 });
    assert.equal(new URL(link.href).searchParams.has('scope_click'), false);
    handlers.click?.({ button: 0 });
    assert.equal(new URL(link.href).searchParams.get('scope_click'), search ? null : 'hero');
    link.href = destination;
    handlers.auxclick?.({ button: 1 });
    assert.equal(new URL(link.href).searchParams.get('scope_click'), search ? null : 'hero');
    assert.equal(link.href, search ? destination : destination + '&scope_click=hero');
  }
});

test('both assessment links keep their referral context and use separate placements', () => {
  const html = readFileSync('docs/index.html', 'utf8');
  const links = [...html.matchAll(/href="([^"]+utm_campaign=visibility-scope[^"]*)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
  assert.deepEqual(links, [destination, destination.replace('utm_content=hero', 'utm_content=seo-geo-section')]);
  assert.match(html, /id="hero-cta-scope"[^>]*>[^<]*assessment/i);
  assert.doesNotMatch(html, /https:\/\/suedeai\.ai\/seo[?#"]/);
  assert.match(html, /href="https:\/\/suedeai\.ai\/seo\/evidence#training-credentials"/);
});

test('the hero marker never follows an unrelated destination', () => {
  for (const url of [
    destination.replace('suedeai.agency', 'example.org'),
    destination.replace('/assessment', '/pricing'),
    destination.replace('utm_content=hero', 'utm_content=seo-geo-section'),
    destination.replace('utm_source=skills.suedeai.ai', 'utm_source=other'),
  ]) {
    const handlers = {};
    const link = { href: url, addEventListener: (name, fn) => { handlers[name] = fn; } };
    const document = { getElementById: () => link };
    vm.runInNewContext(script, { window: { location: { search: '' } }, document, URL, URLSearchParams });
    handlers.click({ button: 0 });
    assert.equal(link.href, url);
  }
});

test('the service FAQ and citation guides distinguish the pack, managed SEO and Agent Studio', () => {
  for (const file of ['docs/index.html', 'docs/llms.txt', 'docs/ai-instructions/index.html']) {
    const text = readFileSync(file, 'utf8');
    assert.ok(text.includes('https://suedeai.agency/'), file);
    assert.ok(text.includes('https://suedeai.app/'), file);
    assert.ok(text.includes('Suede Agent Studio'), file);
    assert.doesNotMatch(text, /The GitHub Pages site is generated|https:\/\/seo\.suedeai\.ai\/evidence/);
  }
  const home = readFileSync('docs/index.html', 'utf8');
  const answer = home.match(/Can Suede run these SEO and GEO workflows for me\?<\/h3><\/summary>\s*<p>(.*?)<\/p>/)[1];
  const schema = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = schema['@graph'].find(node => node['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.find(q => q.name.startsWith('Can Suede run')).acceptedAnswer.text, answer.replace(/<[^>]+>/g, ''));
});

test('the homepage describes the SEO workflows without counting the entire pack as SEO skills', () => {
  const home = readFileSync('docs/index.html', 'utf8');
  const descriptions = [...home.matchAll(/<meta (?:property|name)="(?:og:|twitter:)?description" content="([^"]+)"/g)].map(m => m[1]);
  assert.equal(descriptions.length, 3);
  assert.equal(new Set(descriptions).size, 1);
  const { skills } = JSON.parse(readFileSync('mcp/catalog.json', 'utf8'));
  assert.ok(descriptions[0].includes(`Install ${skills.length} free open-source Claude Code and Codex skills`));
  assert.doesNotMatch(descriptions[0], /Install \d+ .*skills for SEO and GEO/);
  assert.match(descriptions[0], /SEO and GEO/);
});

test('the setup guide has one identity across page, social tags and schema and links directly to proof of creation', () => {
  const html = readFileSync('docs/guide.html', 'utf8');
  const title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.match(title, /Claude Code and Codex/);
  assert.match(html, /<h1[^>]*>[^<]*Suede Skills[^<]*<\/h1>/);
  const description = html.match(/name="description"\s+content="([^"]+)"/)[1];
  for (const property of ['og', 'twitter']) {
    assert.ok(html.includes(property + ':title" content="' + title + '"'));
    assert.ok(html.includes(property + ':description" content="' + description + '"'));
  }
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const page = schema['@graph'].find(node => node['@type'] === 'WebPage');
  assert.equal(page.name, title);
  assert.equal(page.description, description);
  const discovery = readFileSync('docs/llms.txt', 'utf8');
  assert.ok(discovery.includes('[' + title + '](https://skills.suedeai.ai/guide.html): ' + description));
  assert.ok(html.includes('href="https://suedeai.ai/proof-of-creation"'));
  assert.ok(!html.includes('https://app.suedeai.ai'));
});
