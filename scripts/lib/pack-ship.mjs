import fs from 'node:fs';
import path from 'node:path';

export const repo = 'JasonColapietro/suede-creator-skills';
export function receiptFor(receipts, revision) {
  const matches = receipts.filter(r => r.source_revision === revision);
  if (matches.length !== 1) throw new Error('Expected one first-party intake for ' + revision);
  return matches[0];
}

export function currentReceipt(root, data) {
  const dir = path.join(root, 'directory/intake');
  return receiptFor(fs.readdirSync(dir).filter(f => f.endsWith('-suede-skills.json'))
    .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))), data.repos[repo].commit_sha);
}

// The homepage also names every skill in JSON-LD. Only anchors inside the
// catalog count here. The browser pass checks the expanded, rendered links.
export function homepageLinkIssues(html, active) {
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const section = markup.match(/<section\b[^>]*\sid=["']catalog["'][^>]*>([\s\S]*?)<\/section>/i)?.[1];
  if (!section) return ['missing homepage catalog section'];
  const hrefs = [];
  for (const [tag] of section.matchAll(/<a\s[^>]*>/gi)) {
    if (/\s(?:hidden|inert)(?=[\s=>])|\saria-disabled=["']true["']/i.test(tag)) continue;
    const href = tag.match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (href) hrefs.push(href);
  }
  return catalogHrefIssues(hrefs, active);
}

export function catalogHrefIssues(hrefs, active) {
  const counts = new Map();
  const origin = 'https://skills.suedeai.ai';
  for (const href of hrefs) {
    if (!URL.canParse(href, origin)) continue;
    const url = new URL(href, origin);
    const name = url.pathname.match(/^\/skills\/([a-z0-9-]+)\.html$/)?.[1];
    if (name && url.origin === origin) counts.set(name, (counts.get(name) || 0) + 1);
  }
  const issues = [];
  for (const name of active) {
    if (!counts.has(name)) issues.push('missing homepage catalog link ' + name);
    else if (counts.get(name) > 1) issues.push('duplicate homepage catalog link ' + name);
  }
  return issues;
}

export function inventoryIssues(receipt, updates, current) {
  const expected = Object.assign({}, receipt.source_files, ...updates.map(u => u.source_files));
  const issues = [];
  for (const file of [...new Set([...Object.keys(expected), ...current.keys()])].sort()) {
    if (!current.has(file)) issues.push('removed ' + file);
    else if (!Object.hasOwn(expected, file)) issues.push('added ' + file);
    else if (expected[file] !== current.get(file)) issues.push('changed ' + file);
  }
  return issues;
}

// Keep the strict validator's inclusive 40-commit allowance. Also check the
// upcoming landing so a green PR doesn't make the next main build fail.
export function drift(main, advertised, baseDistance, pending) {
  const worst = Math.max((baseDistance ?? 0) + pending, Math.abs(main - advertised),
    Math.abs(main + pending - advertised));
  return { worst, level: worst > 40 ? 'late' : worst >= 30 ? 'warn' : 'ok' };
}

export function themeIssues(state, masthead) {
  const problems = [];
  if (!['http:', 'https:'].includes(state.protocol)) problems.push('serve the production build over HTTP');
  for (const file of masthead ? ['skills-theme', 'pack-masthead'] : ['skills-theme']) {
    if (!state.styles.includes('/assets/' + file + '.css')) problems.push(file + ' stylesheet missing');
  }
  if (state.accent !== '#d9ff5c' || state.background !== 'rgb(1, 1, 2)') problems.push('unexpected palette');
  if (!/^"?Geist"?,/.test(state.heading) || !state.loaded) problems.push('Geist heading unavailable');
  if (state.overflow > 0) problems.push(state.overflow + 'px horizontal overflow');
  return problems;
}
