import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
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

// A normal main..HEAD diff is empty after merge, even if a plugin update
// still serves the old skill set. Compare with the tree that cut this version.
export function versionReport(root = '.') {
  const git = (...args) => execFileSync('git', args, { cwd:root, encoding:'utf8', maxBuffer:16*1024*1024 });
  const read = file => fs.readFileSync(path.join(root, file), 'utf8').trim();
  const base = git('log', '--first-parent', '-1', '--format=%H', 'origin/main', '--', 'VERSION').trim();
  if (!base) throw new Error('Cannot locate the last VERSION change on origin/main');
  const released = git('show', base + ':VERSION').trim();
  const version = read('VERSION');
  const claude = JSON.parse(read('.claude-plugin/plugin.json')).version;
  const codex = JSON.parse(read('.codex-plugin/plugin.json')).version;
  if (version !== claude || version !== codex) {
    return { warn:true, message:`Version mismatch: VERSION ${version}, Claude Code ${claude}, Codex ${codex}. Synchronize both plugin manifests.` };
  }
  const baseline = released + ' at ' + base.slice(0, 10);
  if (version !== released) {
    const order = version.localeCompare(released, 'en', {numeric:true});
    if (order <= 0) return { warn:true, message:`Version ${version} does not advance ${baseline}.` };
    return { warn:false, message:`Plugin version ${version} advances ${baseline}.` };
  }

  const before = new Set(git('ls-tree', '-r', '--name-only', '-z', base, '--', 'skills').split('\0'));
  const files = [
    ...git('diff', '--no-renames', '--name-only', '-z', base, '--', 'skills').split('\0'),
    ...git('ls-files', '--others', '--exclude-standard', '-z', '--', 'skills').split('\0')
  ];
  const touched = new Set();
  for (const file of files) {
    const match = file.match(/^skills\/([a-z0-9-]+)\/(.+)$/);
    if (match && match[2] !== 'CARD.md') touched.add(match[1]);
  }
  const changes = {added:[], updated:[], removed:[]};
  for (const name of [...touched].sort()) {
    const file = 'skills/' + name + '/SKILL.md';
    const exists = fs.existsSync(path.join(root, file));
    if (!before.has(file) && !exists) continue;
    changes[!exists ? 'removed' : before.has(file) ? 'updated' : 'added'].push(name);
  }
  const summary = Object.entries(changes).filter(([, names]) => names.length)
    .map(([kind, names]) => `${names.length} ${kind} (${names.join(', ')})`).join('; ');
  if (!summary) return { warn:false, message:`Skill files match plugin ${baseline}.` };
  return { warn:true, message:`Version drift since ${baseline}: ${summary}. Bump the pack and plugin versions so existing installs can update.` };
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

const escapeHtml = text => text.replace(/&/g, '&amp;');

// Match what a fresh profile needs, even if two surfaces drift together.
// These run in a terminal. Claude Code reads two pasted /plugin lines as one
// command and rejects it, so a copy block never holds a pair of them. The &&
// makes the shell read both lines first. Without it, some terminals hand the
// second line to the first command, which drops it.
export const claudeInstall = (plugin = 'suede-skills') =>
  'claude plugin marketplace add JasonColapietro/suede-creator-skills &&\n  claude plugin install ' + plugin + '@suede';
export const installCommands = {
  'Claude Code': claudeInstall(),
  Codex: 'codex plugin marketplace add JasonColapietro/suede-creator-skills --ref main\ncodex plugin add suede-skills@suede-codex'
};

// The strip near the foot of a page has no copy button, so it gives one line.
export const stripCommand = plugin => '<code><span class="prompt">$</span> ' +
  escapeHtml(claudeInstall(plugin).replace(/\s+/g, ' ')) + '</code>';
export const stripText = 'First install takes two commands in your terminal. After the marketplace is added, install is one. Every skill\u2019s instructions are plain Markdown.';

// Any text a visitor would copy whole that holds two /plugin commands.
export function slashPairs(html) {
  const text = html.replace(/<\/?span\b[^>]*>/g, '').replace(/&#10;|\\n/g, '\n').replace(/&rarr;/g, '\u2192');
  return text.match(/\/plugin (?:marketplace add|install) \S+\s*(?:\n|\u2192|&amp;&amp;)\s*(?:\$ )?\/plugin [^<"'\n]*/g) ?? [];
}

export function installerIssues(installer) {
  const issues = [];
  for (const [label, expected] of Object.entries(installCommands)) {
    const html = escapeHtml(expected);
    if (!installer.includes('<pre><code>' + html + '</code></pre>') ||
        !installer.includes('data-copy="' + html.replace('\n', '&#10;') + '"')) {
      issues.push(label + ' installer commands differ from the expected first install');
    }
  }
  return issues;
}

export function installIssues(page, plugin) {
  const rows = [...page.matchAll(/<div class="install-row">([\s\S]*?)<\/button>/g)];
  const issues = [];
  for (const [label, expected] of Object.entries({...installCommands, 'Claude Code': claudeInstall(plugin)})) {
    const matches = rows.filter(([, row]) => row.includes('<span class="install-label">' + label + '</span>'));
    const row = matches[0]?.[1] ?? '';
    const code = row.match(/<pre class="install-code">([\s\S]*?)<\/pre>/)?.[1];
    const actual = code?.replace(/<[^>]*>/g, '').replace(/^\$ /gm, '').replace(/&amp;/g, '&').trim();
    if (matches.length !== 1 || actual !== expected || !/<button\b[^>]*\sdata-install-copy\b/.test(row)) {
      issues.push(label + ' copy button needs both marketplace setup and plugin install commands');
    }
  }
  return issues;
}
