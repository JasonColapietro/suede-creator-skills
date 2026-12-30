// Builds the Markdown for the "Best Claude skills" guide from the directory's
// own dataset: Suede Skill Check scores, grades, licenses and repositories.
// scripts/build-directory.mjs calls it for the pages.json entry that names
// `"generator": "best-claude-skills"`, writes the result to that entry's
// `source` file, and renders it like every other guide. Nothing here is
// editorial opinion: the ranking is the directory's published score order,
// restricted to third-party skills (Suede's own skills never rank) and to the
// leading skill of each repository. More skills share the top scores than the
// table has rows, so without that limit one repository can fill all of them.

export const TOP_COUNT = 25;
export const INSTALLED_COUNT = 15;
const BASE = 'https://skills.suedeai.ai/directory';

// Skill descriptions are third-party text. Keep the first sentence, flatten
// anything the guide's Markdown renderer treats as syntax, and cap the length.
export function plainSentence(text, max = 120) {
  const flat = String(text || '').replace(/[\r\n\t]+/g, ' ').replace(/[|[\]()*`_<>]/g, ' ').replace(/[—–]/g, '-').replace(/\s+/g, ' ').trim();
  const first = flat.match(/^.*?[.!?](?=\s|$)/)?.[0] || flat;
  if (first.length <= max) return first.replace(/\.$/, '');
  return `${first.slice(0, max - 1).replace(/\s+\S*$/, '')}...`;
}

const fmt = (n) => Number(n).toLocaleString('en-US');
const cell = (text) => String(text).replace(/\|/g, '/');
const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

// The first skill of each repository, in list order.
export function onePerRepository(list) {
  const seen = new Set();
  return list.filter((s) => !seen.has(s.repo) && seen.add(s.repo));
}

// "October 22, 2026", or "October 22 to December 24, 2026" for a range.
export function assessmentDates(skills, assessed) {
  const days = skills.map(assessed).sort();
  const [first, last] = [days[0], days.at(-1)].map(longDate);
  if (first === last) return first;
  return `${days[0].slice(0, 4) === days.at(-1).slice(0, 4) ? first.replace(/, \d{4}$/, '') : first} to ${last}`;
}

// ranked: third-party skills, best first (the directory's byScore order).
// installs(s): installs the Vercel Skills CLI recorded for a skill, 0 when it
// has none; installsDate: the day that snapshot was read. Without a snapshot
// the guide leaves the installs table out.
// assessed(s): the day the skill's source was assessed. The catalog adds and
// reassesses repositories between full reads, so scores carry their own dates.
// A skill with a source route but no current folder (s.route without dir) has
// left its publisher's repository since the assessment. It keeps its listing
// and still counts in the totals, but it cannot be installed, so it never ranks.
// listing(s): absolute listing URL on the directory's base host.
// name(s): display name. categories: categories.json rows.
export function bestClaudeSkillsMarkdown({ ranked, categories, listing, name, assessed, h1, installs = () => 0, installsDate = null }) {
  if (!ranked.length) throw new Error('best-claude-skills: no ranked skills');
  const current = ranked.filter((s) => !s.route || s.route.dir);
  const order = [...current].sort((a, b) => b.score - a.score || installs(b) - installs(a));
  const top = onePerRepository(order).slice(0, TOP_COUNT);
  const popular = installsDate ? onePerRepository(current.filter((s) => installs(s) > 0).sort((a, b) => installs(b) - installs(a))).slice(0, INSTALLED_COUNT) : [];
  const grades = (g) => ranked.filter((s) => s.grade === g).length;
  const repos = new Set(ranked.map((s) => s.repo)).size;
  const open = top.filter((s) => s.open_license).length;
  const best = top[0];
  const tied = current.filter((s) => s.score === best.score).length;
  const dates = assessmentDates(ranked, assessed);
  const leader = tied > 1
    ? `${fmt(tied)} skills share the top score of ${best.score} on the 0 to 99 scale${popular.length ? `, and \`${best.name}\` from ${best.repo} has the most recorded installs of them` : `, led by \`${best.name}\` from ${best.repo}`}`
    : `the highest-graded Claude skill in the directory is \`${best.name}\` from ${best.repo}, at a score of ${best.score} on the 0 to 99 scale`;
  const used = popular[0];
  const row = (s, i) => `| ${i + 1} | [${cell(name(s))}](${listing(s)}) | ${cell(s.repo)} | ${s.score} · ${s.grade} | ${cell(plainSentence(s.summary || s.description))} |`;
  const usedRow = (s, i) => `| ${i + 1} | [${cell(name(s))}](${listing(s)}) | ${cell(s.repo)} | ${fmt(installs(s))} | ${s.score} · ${s.grade} | ${cell(plainSentence(s.summary || s.description))} |`;
  const catRows = categories
    .map((c) => ({ c, s: order.find((x) => x.category === c.slug) }))
    .filter((x) => x.s)
    .sort((a, b) => b.s.score - a.s.score || a.c.title.localeCompare(b.c.title))
    .map(({ c, s }) => `| [${cell(name(s))}](${listing(s)}) | ${cell(c.title)} | ${cell(s.repo)} | ${s.score} · ${s.grade} |`);
  const l = [];
  l.push(`# ${h1}`, '',
    'By [Jason Colapietro](https://suedeai.ai/founder), Founder and CEO of Suede.', '',
    `Scores come from source assessments dated ${dates}.`, '');
  l.push(`**Short answer:** ${leader}.${used ? ` The most installed is \`${used.name}\` from ${used.repo}, with ${fmt(installs(used))} installs recorded by the Vercel Skills CLI and a grade of ${used.grade}.` : ''} The top ${top.length} below take the best skill from each repository, ranked by Suede Skill Check score across ${fmt(ranked.length)} third-party skills from ${fmt(repos)} repositories. Claude Code, Codex and Cursor read the same Agent Skills format, and each listing shows how to install the skill from its publisher.`, '');
  l.push(`## What are the best Claude skills right now?`, '',
    `These are the ${top.length} highest-scoring third-party skills in the directory, one from each repository, in score order. ${popular.length ? 'When scores tie, the skill with more recorded installs comes first, then the one whose repository more curated lists cite.' : 'Ties break by how many curated skill lists cite the repository.'} Suede's own skills are listed separately and never rank here.`, '',
    '| # | Skill | Repository | Score | What it does |', '| ---: | --- | --- | ---: | --- |', ...top.map(row), '',
    `Want more than ${top.length}? Open the [top 100 skills by score](${BASE}/top/) or [sort every listing by score](${BASE}/?sort=score).`, '');
  if (popular.length) l.push(`## Which Claude skills are installed the most?`, '',
    `The most installed listed skill from each of ${popular.length} repositories, by installs the [Vercel Skills CLI](https://github.com/vercel-labs/skills) recorded as of ${longDate(installsDate)}. Installs show what other people chose; the score beside each one shows how complete its published files are. Skills that have left the repository we assessed are not ranked here.`, '',
    '| # | Skill | Repository | Installs | Score | What it does |', '| ---: | --- | --- | ---: | ---: | --- |', ...popular.map(usedRow), '',
    `See the [100 most installed skills](${BASE}/top/#most-installed), including every skill from the same repository.`, '');
  l.push(`## What is the best Claude skill in each category?`, '',
    `The highest-scoring skill in each of the directory's ${catRows.length} categories, so you can start from the job you need done.`, '',
    '| Skill | Category | Repository | Score |', '| --- | --- | --- | ---: |', ...catRows, '');
  l.push(`## How are the best Claude skills ranked?`, '',
    `Every listed skill gets a [Suede Skill Check score](${BASE}/methodology/) from 0 to 99. The score adds points for passing the structural checks, a clear trigger description, a stated boundary, instruction depth, bundled references and scripts, recent commits, citations from curated lists, and declared tool permissions. A is 90 to 99, B is 80 to 89, C is 70 to 79 and D is below 70. Across the listed third-party skills, ${fmt(grades('A'))} of ${fmt(ranked.length)} third-party skills earn an A.`, '',
    'The score measures the evidence in the skill\'s published files. It does not measure how a skill performs in your project, so read each SKILL.md and check which outside services it calls before you install it.', '');
  l.push(`## How do you install one of the best Claude skills?`, '',
    'Each listing shows the route its publisher supports. For most skills the fastest is the skills CLI, run against the skill\'s source folder on GitHub:', '',
    '```sh', 'npx skills add https://github.com/<owner>/<repo>/tree/main/<path-to-skill>', '```', '',
    `For the folders Claude Code and Codex load skills from, and for plugin marketplaces, read [How to install agent skills in Claude Code, Codex and Cursor](${BASE}/guides/install-agent-skills/). To compare skills for one job, use the [shortlists by task](${BASE}/for/) or browse [skills by topic](${BASE}/topics/).`, '');
  l.push('## FAQ', '',
    '### What are Claude skills?', '',
    'A Claude skill is a folder with a SKILL.md file that teaches Claude Code or another agent how to do one job, such as reviewing a pull request or auditing a page. The agent reads the skill\'s description to decide when to load it, then follows its instructions and any bundled scripts.', '',
    '### Which Claude skill scores highest?', '',
    tied > 1
      ? `${fmt(tied)} skills share the highest score, ${best.score} on the 0 to 99 scale. \`${best.name}\` from ${best.repo}, assessed ${longDate(assessed(best))}, ranks first among them.`
      : `\`${best.name}\` from ${best.repo}, with a score of ${best.score} on the 0 to 99 scale. Its source was assessed ${longDate(assessed(best))}.`, '',
    ...(used ? ['### What is the most popular Claude skill?', '',
      `\`${used.name}\` from ${used.repo} has the most installs of any listed skill: ${fmt(installs(used))} recorded by the Vercel Skills CLI as of ${longDate(installsDate)}. It scores ${used.score}, grade ${used.grade}.`, ''] : []),
    '### Are the best Claude skills free?', '',
    open === top.length
      ? `Yes. All ${top.length} skills in the table list an open license, and each links to its source repository. Some call outside services that need your own account.`
      : `${open} of the ${top.length} skills in the table list an open license. Each listing shows its license and links to its source repository.`, '',
    '### Do these skills work in Codex and Cursor too?', '',
    'Yes. Claude Code, Codex and Cursor all read skills in the Agent Skills format, a folder with a SKILL.md file. The listing for each skill shows its install route.', '',
    '### How often is the ranking updated?', '',
    'The directory re-reads its sources on each refresh and recomputes scores from the saved evidence. This page is rebuilt from that data. The dates at the top say when the sources were assessed and when the installs were read.', '');
  l.push('## Quotable facts', '',
    `- The directory lists ${fmt(ranked.length)} third-party skills from ${fmt(repos)} repositories (sources assessed ${dates}).`,
    `- Grades across those skills: ${fmt(grades('A'))} A, ${fmt(grades('B'))} B, ${fmt(grades('C'))} C and ${fmt(grades('D'))} D.`,
    tied > 1
      ? `- ${fmt(tied)} skills share the highest score, ${best.score} on the 0 to 99 scale.`
      : `- The highest-scoring skill is \`${best.name}\` with a score of ${best.score} on the 0 to 99 scale.`,
    ...(used ? [`- The most installed listed skill is \`${used.name}\` from ${used.repo}, with ${fmt(installs(used))} installs recorded by the Vercel Skills CLI as of ${longDate(installsDate)}.`] : []),
    `- ${open} of the top ${top.length} skills, one per repository, list an open license.`, '');
  return l.join('\n');
}
