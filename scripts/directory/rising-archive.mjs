// The Rising Skills archive: one indexable page per recorded week of breakout
// GitHub repositories, plus a hub. scripts/directory/breakout.mjs saves each
// week's list to directory/growth/breakout-history/<date>.json; this module
// reads that folder and renders the archive from it. Every figure is a saved
// GitHub search result, with the date it was recorded.
import fs from 'node:fs';
import path from 'node:path';
import { validateBreakout, isLikelyLureEntry } from './breakout.mjs';

// Same phrase guard as scripts/build-directory.mjs (see
// tests/test_neutral_oss_positioning.py): a third-party description that
// carries one is left blank rather than rendered.
const REJECTED = /telegram|join discord|follow on x|airdrop|passport stamp|stampable|points-ready|future rewards|suede holder|suede-ready|suede intake|suede transfer|stamping api|passport signal|patented signing device|suede ambassador/i;
export const ARCHIVE_PATH = 'directory/rising/archive/';
export const weekPath = (date) => `${ARCHIVE_PATH}${date}/`;
export const ARCHIVE_TITLE = 'Trending GitHub Repos for AI Agents: Weekly Archive';
export const ARCHIVE_H1 = 'Trending GitHub repos for AI agents, week by week';

// Repositories GitHub has since taken down. Their archive rows keep rank and
// stars as recorded but lose the dead link and the description.
export function loadRemovedRepos(root) {
  const file = path.join(root, 'directory/growth/removed-repos.json');
  if (!fs.existsSync(file)) return new Set();
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(doc.checked || '') || !Array.isArray(doc.repos) || !doc.repos.every(r => /^[\w.-]+\/[\w.-]+$/.test(r)))
    throw new Error('removed-repos.json: needs a checked date and owner/repo names');
  return new Set(doc.repos.map(r => r.toLowerCase()));
}

// Every week is re-checked against the current lure filter, so a rule added
// later takes its catches off the past weeks' pages too.
export function loadBreakoutHistory(root) {
  const dir = path.join(root, 'directory/growth/breakout-history');
  if (!fs.existsSync(dir)) return [];
  const removed = loadRemovedRepos(root);
  return fs.readdirSync(dir).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse().map(f => {
    const doc = validateBreakout(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
    if (`${doc.date}.json` !== f) throw new Error(`breakout-history/${f}: date ${doc.date} does not match the file name`);
    return { ...doc, repos: doc.repos.filter(r => !isLikelyLureEntry(r)).map(r => removed.has(r.repo.toLowerCase()) ? { ...r, removed: true } : r) };
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDate = (iso) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;
export const longDate = (iso) => `${shortDate(iso)}, ${iso.slice(0, 4)}`;
export const weekTitle = (w) => `New AI Agent Repos on GitHub: ${shortDate(w.since)} to ${shortDate(w.date)}, ${w.date.slice(0, 4)}`;
export const weekHeading = (w) => `New AI agent repos on GitHub, ${shortDate(w.since)} to ${shortDate(w.date)}, ${w.date.slice(0, 4)}`;

export function renderRisingArchive({ history, emit, rel, esc, fmt, table, faqSection }) {
  if (!history.length) return;
  const latest = history[0];
  const ext = (r) => r.removed ? `${esc(r.repo)} (removed from GitHub)` : `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.repo)}</a>`;
  const repoRows = (repos) => repos.map((r, i) => [String(i + 1), ext(r), fmt(r.stars), r.created ? esc(longDate(r.created)) : '', esc(r.language || ''), esc(r.license || ''), esc(r.removed || REJECTED.test(r.description || '') ? '' : r.description || '')]);
  const heads = ['#', 'Repository', 'Stars', 'Created', 'Language', 'License', 'Description'];
  const total = history.reduce((n, w) => n + w.repos.length, 0);
  const faq = faqSection(ARCHIVE_PATH, [
    ['How are the trending GitHub repos chosen?', 'Each week the directory searches GitHub for repositories created in the previous seven days that match agent topics such as Claude skills, agent skills, Claude Code, MCP servers, Codex, Cursor and AI automation. It drops forks, archived repositories and repositories that look like malware lures, keyword spam or star-farm clones, then ranks the rest by GitHub stars and keeps the top twelve. Past weeks are re-checked whenever the filter gains a rule, and a repository that fails comes off the page.'],
    ['What do the star counts mean?', 'They are the GitHub star counts on the date the week was recorded. A repository keeps gaining stars after that date, so an older week shows the count it had then, not its count today.'],
    ['Are these repos graded like the skills in the directory?', 'No. They are too new to have a Suede Skill Check score. The graded listings are in the directory and on Rising Skills; read a repository’s source before you install anything from it.'],
    ['Where do I find this week’s list?', 'Rising Skills shows the current week. This archive keeps every recorded week at its own address.'],
  ]);
  emit({ here: ARCHIVE_PATH, title: ARCHIVE_TITLE, heading: ARCHIVE_H1, trail: [['directory/rising/', 'Rising Skills']], extraLd: [faq.ld],
    keywords: ['trending github repos', 'top github repos', 'github repos for ai agents', 'new agent repositories', 'rising skills archive'],
    description: 'Every recorded week of new GitHub repos for AI agents, ranked by stars, with language, license and source links. Updated each week from GitHub search.',
    body: `<p class="lead">Top GitHub repos for AI agents, one page per recorded week, ranked by stars.</p><p>${fmt(history.length)} weeks recorded, ${fmt(total)} repository entries. The latest week ends ${esc(longDate(latest.date))}. For graded skills and install counts, read <a href="${rel(ARCHIVE_PATH, 'directory/rising/')}">Rising Skills</a>.</p>
<section class="panel"><h2>Top GitHub repos for AI agents, latest week</h2><p>Created ${esc(shortDate(latest.since))} to ${esc(shortDate(latest.date))}. <a href="${rel(ARCHIVE_PATH, weekPath(latest.date))}">Open the full week</a>.</p>${table(heads, repoRows(latest.repos.slice(0, 5)))}</section>
<section class="panel"><h2>Every recorded week</h2><div class="links">${history.map(w => `<a class="link-row" href="${rel(ARCHIVE_PATH, weekPath(w.date))}"><b>${esc(shortDate(w.since))} to ${esc(shortDate(w.date))}, ${esc(w.date.slice(0, 4))}</b><span>${esc(w.repos.slice(0, 3).map(r => `${r.repo} (${fmt(r.stars)} stars)`).join(', '))}</span></a>`).join('')}</div></section>
${faq.html}`,
  });
  history.forEach((w, i) => {
    const here = weekPath(w.date);
    const newer = history[i - 1], older = history[i + 1];
    emit({ here, title: weekTitle(w), heading: weekHeading(w), trail: [['directory/rising/', 'Rising Skills'], [ARCHIVE_PATH, 'Archive']],
      keywords: [`ai agent repos created ${w.since} to ${w.date}`, 'new github repos for ai agents', 'agent repositories'],
      description: `New GitHub repositories for AI agents created ${shortDate(w.since)} to ${shortDate(w.date)}, ${w.date.slice(0, 4)}, ranked by stars with language, license and source links.`,
      body: `<p class="lead">${fmt(w.repos.length)} repositories created ${esc(shortDate(w.since))} to ${esc(shortDate(w.date))}, ranked by GitHub stars on ${esc(longDate(w.date))}.</p>
<section class="panel"><h2>Repositories this week</h2>${table(heads, repoRows(w.repos))}<p>These repositories are too new to have a Suede Skill Check score. Read the source before you install.</p></section>
<section class="panel"><h2>Other weeks</h2><p>${[older ? `<a href="${rel(here, weekPath(older.date))}">Previous week (${esc(shortDate(older.since))} to ${esc(shortDate(older.date))})</a>` : '', newer ? `<a href="${rel(here, weekPath(newer.date))}">Next week (${esc(shortDate(newer.since))} to ${esc(shortDate(newer.date))})</a>` : '', `<a href="${rel(here, ARCHIVE_PATH)}">All trending GitHub repos weeks</a>`, `<a href="${rel(here, 'directory/rising/')}">Rising Skills</a>`].filter(Boolean).join(' · ')}</p></section>`,
    });
  });
}
