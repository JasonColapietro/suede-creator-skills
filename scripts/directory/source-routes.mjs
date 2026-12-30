// Catalog scores describe a specific source revision. A publisher can move a
// folder or retire a skill before the next catalog review. Scope each check to
// its reviewed revision so a refresh never inherits an obsolete route.
import inventory from '../../directory/source-routes.json' with { type: 'json' };

function validDir(dir) {
  if (typeof dir !== 'string' || !dir.split('/').every(s => /^[\w.-]+$/.test(s) && !['.', '..'].includes(s))) {
    throw new Error('Invalid publisher folder ' + dir);
  }
  return dir;
}

const imageTasks = {
  'brandkit': 'Create a brand board to compare logo variations, color combinations and type choices. Start with a brand name, an audience and a few references. The result can guide a discussion about which identity to develop.',
  'imagegen-frontend-mobile': 'Plan an iOS or Android screen flow. For an onboarding sequence, describe the action on each screen and the next step. Compare the resulting images for readable text, consistent navigation and clear button labels.',
  'imagegen-frontend-web': 'Plan a website with one horizontal image per section. For a landing page, describe the opening message, a product demonstration and a pricing comparison. You can then review each section separately before writing the page code.',
};
const successors = new Map([
  ['apollographql/skills/apollo-connectors', ['graphos-factory', 'Apollo now recommends GraphOS Factory to build and maintain a Connectors subgraph from a REST API.']],
  ['apify/agent-skills/apify-generate-output-schema', ['apify-actor-development', 'Apify moved output schema generation into its Actor Development skill.']],
]);

export function sourceRoute(skill, revision) {
  const config = inventory.repositories[skill.repo];
  if (!config || revision !== config.revision) return null;
  const {repo, dir, slug} = skill;
  const checked = inventory.checked;
  const github = 'https://github.com/' + repo;
  const tree = current => github + '/tree/main/' + validDir(current);
  if (config.unavailable) return {kind: 'unavailable', checked,
    text: 'We could not reach the publisher’s repository on ' + checked + '. The report preserves the assessment and the original source reference.'};
  if (repo === 'Leonxlnx/taste-skill' && Object.hasOwn(imageTasks, slug) && skill.description.startsWith('Moved to github.com/Leonxlnx/imagegen-skills.')) {
    return {kind: 'replacement', checked, intro: imageTasks[slug],
      text: 'The publisher moved this skill to the imagegen-skills repository.',
      url: 'https://github.com/Leonxlnx/imagegen-skills/tree/main/skills/' + slug, label: 'Open ' + slug + ' in imagegen-skills'};
  }
  const next = successors.get(repo + '/' + slug);
  if (next && /^deprecated/i.test(skill.description)) return {kind: 'replacement', checked,
    text: next[1], url: tree('skills/' + next[0]), label: 'View ' + next[0], successor: next[0]};
  if (config.replacements && Object.hasOwn(config.replacements, slug)) {
    const path = config.replacements[slug];
    const name = path.split('/').at(-1);
    return {kind: 'replacement', checked, url: tree(path), label: 'View ' + name,
      text: 'GooseWorks retired ' + skill.name + ' and recommends ' + name + ' for this task.',
      evidence: config.publisher_map};
  }
  if (config.retired?.includes(slug) || config.superseded?.includes(slug)) {
    return {kind: 'retired', checked, url: config.publisher_map, label: 'See the publisher’s migration notes',
      text: 'GooseWorks lists ' + skill.name + ' as ' + (config.retired.includes(slug) ? 'retired.' : 'superseded.')};
  }
  if (config.moved && Object.hasOwn(config.moved, dir)) {
    const current = validDir(config.moved[dir]);
    if (current.split('/').includes('.legacy')) return {kind: 'legacy', checked,
      text: 'The publisher keeps this skill in a legacy folder. Consult its current setup guide before choosing a version.',
      url: github, label: 'Review the current LangChain collection'};
    return {kind: 'moved', checked, dir: current, url: tree(current), label: 'Read the current source',
      text: 'The publisher moved this skill to ' + current + '. The install steps use the current location.'};
  }
  if (config.historical?.includes(dir)) return {kind: 'historical', checked, url: github,
    text: 'The reviewed folder was absent from the publisher’s current branch on ' + checked + '. Use the source revision below to inspect the files Suede assessed.',
    label: 'Browse the current repository'};
  return null;
}

// A publisher can change a skill's license after the review. The listing then
// states the current license with both dates, while the score and the saved
// record keep describing the reviewed version.
export function currentLicense(skill, revision) {
  const config = inventory.repositories[skill.repo];
  const next = config?.relicensed;
  if (!next || revision !== config.revision || !next.skills.includes(skill.slug)) return null;
  const {license, open_license, changed, commit, checked} = next;
  return {license, open_license, relicensed: {previous_license: skill.license, changed, checked,
    commit_url: 'https://github.com/' + skill.repo + '/commit/' + commit}};
}

// Keep the exact historical source in the report and avoid dead anchors in
// reader-facing HTML. Only confirmed unavailable repository paths qualify.
export function sourceLinks(repos) {
  const offline = Object.entries(inventory.repositories)
    .filter(([repo, entry]) => entry.unavailable && repos[repo]?.commit_sha === entry.revision)
    .map(([repo]) => 'https://github.com/' + repo.toLowerCase());
  return html => {
    if (!html.includes('github.com/')) return html;
    return html.replace(/<a\b[^>]*\bhref="(https:\/\/github\.com\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (tag, url, label) => {
      const target = url.toLowerCase().split(/[?#]/)[0];
      return offline.some(base => target === base || target.startsWith(base + '/')) ? label : tag;
    });
  };
}
