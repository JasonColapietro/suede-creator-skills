// Builds the Markdown for the "Best Claude skills" guide from the directory's
// own dataset: Suede Skill Check scores, grades, licenses and repositories.
// scripts/build-directory.mjs calls it for the pages.json entry that names
// `"generator": "best-claude-skills"`, writes the result to that entry's
// `source` file, and renders it like every other guide. Nothing here is
// editorial opinion: the ranking is the directory's published score order,
// restricted to third-party skills (Suede's own skills never rank).

export const TOP_COUNT = 25;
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

// ranked: third-party skills, best first (the directory's byScore order).
// listing(s): absolute listing URL on the directory's base host.
// name(s): display name. categories: categories.json rows.
export function bestClaudeSkillsMarkdown({ ranked, categories, listing, name, snapshot, h1, year }) {
  if (!ranked.length) throw new Error('best-claude-skills: no ranked skills');
  const top = ranked.slice(0, TOP_COUNT);
  const grades = (g) => ranked.filter((s) => s.grade === g).length;
  const repos = new Set(ranked.map((s) => s.repo)).size;
  const open = top.filter((s) => s.open_license).length;
  const best = top[0];
  const row = (s, i) => `| ${i + 1} | [${cell(name(s))}](${listing(s)}) | ${cell(s.repo)} | ${s.score} · ${s.grade} | ${cell(plainSentence(s.description))} |`;
  const catRows = categories
    .map((c) => ({ c, s: ranked.find((x) => x.category === c.slug) }))
    .filter((x) => x.s)
    .sort((a, b) => b.s.score - a.s.score || a.c.title.localeCompare(b.c.title))
    .map(({ c, s }) => `| [${cell(name(s))}](${listing(s)}) | ${cell(c.title)} | ${cell(s.repo)} | ${s.score} · ${s.grade} |`);
  const l = [];
  l.push(`# ${h1}`, '',
    'By [Jason Colapietro](https://suedeai.ai/founder), Founder and CEO of Suede.', '',
    `Reviewed from the directory snapshot of ${longDate(snapshot)}.`, '');
  l.push(`**Short answer:** the highest-graded Claude skill in the directory is \`${best.name}\` from ${best.repo}, at a score of ${best.score} on the 0 to 99 scale. The top ${top.length} below are ranked by Suede Skill Check score, 0 to 99, across ${fmt(ranked.length)} third-party skills from ${fmt(repos)} repositories. Claude Code, Codex and Cursor read the same Agent Skills format, so each pick installs from its source repository with one command.`, '');
  l.push(`## What are the best Claude skills right now?`, '',
    `These are the ${top.length} highest-scoring third-party skills in the directory, in score order. Ties break by how many curated skill lists cite the repository. Suede's own skills are listed separately and never rank here.`, '',
    '| # | Skill | Repository | Score | What it does |', '| ---: | --- | --- | ---: | --- |', ...top.map(row), '',
    `Want more than ${top.length}? Open the [top 100 skills by score](${BASE}/top/) or [sort every listing by score](${BASE}/?sort=score).`, '');
  l.push(`## What is the best Claude skill in each category?`, '',
    `The highest-scoring skill in each of the directory's ${catRows.length} categories, so you can start from the job you need done.`, '',
    '| Skill | Category | Repository | Score |', '| --- | --- | --- | ---: |', ...catRows, '');
  l.push(`## How are the best Claude skills ranked?`, '',
    `Every listed skill gets a [Suede Skill Check score](${BASE}/methodology/) from 0 to 99. The score adds points for passing the structural checks, a clear trigger description, a stated boundary, instruction depth, bundled references and scripts, recent commits, citations from curated lists, and declared tool permissions. A is 90 to 99, B is 80 to 89, C is 70 to 79 and D is below 70. In this snapshot ${fmt(grades('A'))} of ${fmt(ranked.length)} third-party skills earn an A.`, '',
    'The score measures the evidence in the skill\'s published files. It does not measure how a skill performs in your project, so read each SKILL.md and check which outside services it calls before you install it.', '');
  l.push(`## How do you install one of the best Claude skills?`, '',
    'Every listing has copy-ready commands. The fastest route for most agents is the skills CLI, run against the skill\'s source folder on GitHub:', '',
    '```sh', 'npx skills add https://github.com/<owner>/<repo>/tree/main/<path-to-skill>', '```', '',
    `For the folders Claude Code and Codex load skills from, and for plugin marketplaces, read [How to install agent skills in Claude Code, Codex and Cursor](${BASE}/guides/install-agent-skills/). To compare skills for one job, use the [shortlists by task](${BASE}/for/) or browse [skills by topic](${BASE}/topics/).`, '');
  l.push('## FAQ', '',
    '### What are Claude skills?', '',
    'A Claude skill is a folder with a SKILL.md file that teaches Claude Code or another agent how to do one job, such as reviewing a pull request or auditing a page. The agent reads the skill\'s description to decide when to load it, then follows its instructions and any bundled scripts.', '',
    '### Which Claude skill scores highest?', '',
    `\`${best.name}\` from ${best.repo}, with a score of ${best.score} on the 0 to 99 scale, in the ${longDate(snapshot)} snapshot.`, '',
    '### Are the best Claude skills free?', '',
    open === top.length
      ? `Yes. All ${top.length} skills in the table list an open license, and each links to its source repository. Some call outside services that need your own account.`
      : `${open} of the ${top.length} skills in the table list an open license. Each listing shows its license and links to its source repository.`, '',
    '### Do these skills work in Codex and Cursor too?', '',
    'Yes. Claude Code, Codex and Cursor all read skills in the Agent Skills format, a folder with a SKILL.md file. The listing for each skill shows its install route.', '',
    '### How often is the ranking updated?', '',
    'The directory re-reads its sources on each refresh and recomputes scores from the saved evidence. This page is rebuilt from that data, and the snapshot date above says which read it reflects.', '');
  l.push('## Quotable facts', '',
    `- The directory lists ${fmt(ranked.length)} third-party skills from ${fmt(repos)} repositories (snapshot of ${longDate(snapshot)}).`,
    `- Grades across those skills: ${fmt(grades('A'))} A, ${fmt(grades('B'))} B, ${fmt(grades('C'))} C and ${fmt(grades('D'))} D.`,
    `- The highest-scoring skill is \`${best.name}\` with a score of ${best.score} on the 0 to 99 scale.`,
    `- ${open} of the top ${top.length} skills list an open license.`, '');
  return l.join('\n');
}
