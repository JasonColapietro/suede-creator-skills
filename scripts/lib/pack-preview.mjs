import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { catalogHrefIssues, themeIssues } from './pack-ship.mjs';

const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.woff2':'font/woff2', '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.json':'application/json' };

function serve(root) {
  return http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const file = fs.realpathSync(root + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
      if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) throw new Error('File unavailable');
      res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
      res.end(fs.readFileSync(file));
    } catch {
      res.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
}

async function renderedTheme() {
  await document.fonts.ready;
  const body = getComputedStyle(document.body);
  return {
    protocol: location.protocol,
    styles: [...document.styleSheets].filter(s => s.href && !s.disabled && s.cssRules.length)
      .map(s => new URL(s.href).pathname),
    background: body.backgroundColor,
    accent: body.getPropertyValue('--gold').trim(),
    heading: getComputedStyle(document.querySelector('h1')).fontFamily,
    loaded: [...document.fonts].some(f => f.family === 'Geist' && f.status === 'loaded'),
    overflow: document.documentElement.scrollWidth - innerWidth
  };
}

async function renderedCatalogIssues(page, active) {
  const disclosure = page.locator('#catalog details').first();
  if (await disclosure.count() && !await disclosure.evaluate(el => el.open)) {
    await disclosure.locator('summary').first().click();
  }
  const hrefs = await page.locator('#catalog a[href]:visible').evaluateAll(links => links
    .filter(link => !link.closest('[inert], [aria-disabled="true"]') &&
      getComputedStyle(link).pointerEvents !== 'none' && link.innerText.trim())
    .map(link => link.getAttribute('href')));
  return catalogHrefIssues(hrefs, active);
}

export async function preview(names) {
  for (const name of names) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || !fs.existsSync('skills/' + name + '/SKILL.md')) {
      throw new Error('Unknown skill ' + name);
    }
  }
  const active = fs.readdirSync('skills').filter(name => fs.existsSync('skills/' + name + '/SKILL.md'));
  const { chromium } = createRequire(import.meta.url)('playwright');
  execFileSync('node', ['scripts/build-vercel.mjs'], { env:{...process.env, SUEDE_SITE:'skills'}, stdio:'inherit' });
  const server = serve(fs.realpathSync('dist/out'));
  await once(server, 'listening');
  let browser;
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({ channel:process.env.SUEDE_CHROME_CHANNEL });
    const page = await browser.newPage({serviceWorkers:'block', reducedMotion:'reduce'});
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const captures = new Map();
    for (const [label, route] of [['home','/'], ['catalog','/skills/'], ...names.map(n => [n,'/skills/' + n + '.html'])]) {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height:850 });
        const response = await page.goto(origin + route);
        if (!response?.ok() || page.url() !== origin + route) throw new Error('Cannot load ' + route);
        await page.locator('h1').first().waitFor({state:'visible'});
        const state = await page.evaluate(renderedTheme);
        const issues = themeIssues(state, route !== '/');
        if (route.endsWith('.html')) {
          // Illustrated pages keep their own hero and put the grid at the end of main.
          const tiles = page.locator('main .skill-position .pack-matrix .pack-tile:visible');
          const count = await tiles.count();
          if (count !== active.length) issues.push('skill grid shows ' + count + ' of ' + active.length + ' tiles');
        }
        // Keep the initial homepage view for screenshots, then exercise the disclosure.
        const capture = await page.screenshot({animations:'disabled'});
        if (route === '/') issues.push(...await renderedCatalogIssues(page, active));
        if (issues.length) throw new Error(route + ' at ' + width + 'px: ' + issues.join(', ') + '\n' + JSON.stringify(state));
        captures.set(label + '-' + width + '.png', capture);
        console.log('Verified ' + route + ' at ' + width + 'px');
      }
    }
    const dir = process.env.SUEDE_PREVIEW_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'suede-preview-'));
    fs.mkdirSync(dir, { recursive:true });
    for (const [name, png] of captures) fs.writeFileSync(path.join(dir, name), png);
    console.log('Screenshots in ' + dir);
  } finally {
    server.close();
    await browser?.close();
  }
}
