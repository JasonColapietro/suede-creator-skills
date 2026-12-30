import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { catalogHrefIssues, installCommands, themeIssues } from './pack-ship.mjs';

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

async function settle() {
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
}

// A command may scroll inside its own box even when the page fits.
export async function commandIssues(page, selector) {
  await page.evaluate(settle);
  return page.locator(selector + ':visible').evaluateAll(commands => {
    if (!commands.length) return ['missing visible install command'];
    const issues = [];
    for (const box of commands) {
      const rect = box.getBoundingClientRect();
      const excess = Math.max(box.scrollWidth - box.clientWidth, -rect.left, rect.right - innerWidth);
      if (excess > 0.5) issues.push('install command exceeds bounds by ' + Math.ceil(excess) + 'px');
    }
    return issues;
  });
}

async function detailInstallIssues(page) {
  const issues = await commandIssues(page, 'pre.install-code');
  for (const [label, expected] of Object.entries(installCommands)) {
    const row = page.locator('.install-row').filter({has:page.getByText(label, {exact:true})});
    const button = row.locator('[data-install-copy]:visible');
    if (await button.count() !== 1 || await row.locator('pre.install-code:visible').count() !== 1) {
      issues.push('missing ' + label + ' command or copy button');
      continue;
    }
    await page.evaluate(() => { window.copiedCommand = null; });
    await button.click({timeout:5000});
    if (await page.evaluate(() => window.copiedCommand) !== expected) {
      issues.push(label + ' copy button did not copy both first-install commands');
    }
  }
  return issues;
}

async function installerIssues(page) {
  const tabs = await page.locator('.picker-tabs [role="tab"]').all();
  if (!tabs.length) return ['missing installer tabs'];
  const issues = [];
  for (const tab of tabs) {
    const id = await tab.getAttribute('aria-controls');
    await tab.click();
    const problems = await commandIssues(page, '#' + id + ' .terminal-body pre');
    issues.push(...problems.map(problem => id + ': ' + problem));
  }
  return issues;
}

function renderedTheme() {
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
  const active = fs.readdirSync('skills').filter(name => fs.existsSync('skills/' + name + '/SKILL.md'));
  if (!names.length || (names.length === 1 && names[0] === '--all')) names = active;
  for (const name of names) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || !fs.existsSync('skills/' + name + '/SKILL.md')) {
      throw new Error('Unknown skill ' + name);
    }
  }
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
    // Observe each site's actual click handler without touching the host clipboard.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {value:{
        writeText: async text => { window.copiedCommand = text; }
      }});
    });
    const captures = new Map();
    let latestRelease;
    for (const [label, route] of [['home','/'], ['catalog','/skills/'], ['installer','/plugins.html'], ...names.map(n => [n,'/skills/' + n + '.html'])]) {
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height:850 });
        const response = await page.goto(origin + route);
        if (!response?.ok() || page.url() !== origin + route) throw new Error('Cannot load ' + route);
        await page.locator('h1').first().waitFor({state:'visible'});
        await page.evaluate(settle);
        const state = await page.evaluate(renderedTheme);
        const issues = themeIssues(state, route.startsWith('/skills/'));
        if (route === '/') {
          const first = page.locator('.clog-item').first();
          const version = (await page.locator('.clog-fresh').innerText()).split(' ')[1];
          const status = (await first.getAttribute('data-status')) || 'released';
          latestRelease = {
            label: 'Version ' + version + ' ' + status + ' ' + await first.locator('.clog-date').innerText(),
            href: await first.locator('.clog-hash').getAttribute('href')
          };
        }
        if (route === '/skills/') {
          issues.push(...await commandIssues(page, '.install-all code'));
          const label = page.locator('#changelog .clog-fresh');
          const commit = page.locator('#changelog ol.clog li').first().locator('.clog-hash');
          if (!await label.isVisible() || await label.innerText() !== latestRelease.label ||
              !await commit.isVisible() || await commit.getAttribute('href') !== latestRelease.href) {
            issues.push('catalog release label or commit differs from homepage');
          }
        }
        if (route.startsWith('/skills/') && route.endsWith('.html')) {
          // Illustrated pages keep their own hero and put the grid at the end of main.
          const tiles = page.locator('main .skill-position .pack-matrix .pack-tile:visible');
          const count = await tiles.count();
          if (count !== active.length) issues.push('skill grid shows ' + count + ' of ' + active.length + ' tiles');
        }
        // Capture the initial view before changing tabs or expanding the catalog.
        const capture = await page.screenshot({animations:'disabled'});
        if (route === '/plugins.html') issues.push(...await installerIssues(page));
        if (route.startsWith('/skills/') && route.endsWith('.html')) issues.push(...await detailInstallIssues(page));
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
