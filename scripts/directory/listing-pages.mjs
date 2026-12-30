// The search index distinguishes published pages from repository fragments.
// Use only published URLs and topic assignments for the standalone site.
import examples from '../../directory/editorial/listing-examples.json' with { type: 'json' };
import choices from '../../directory/editorial/task-choices.json' with { type: 'json' };
import catalog from '../../directory/skills.json' with { type: 'json' };
import index from '../../docs/directory/search-index.json' with { type: 'json' };
import taxonomy from '../../directory/topics.json' with { type: 'json' };
import categories from '../../directory/categories.json' with { type: 'json' };
import { fitSentences } from './metadata.mjs';

const topics = new Map(taxonomy.topics.map(t => [t.id, t.name]));
const category = new Map(categories.map(c => [c.slug, c.title]));
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// Expand ambiguous names against the specific publisher's listing. Keep the
// actual package names in the index, SoftwareSourceCode node and CLI examples.
// Each entry is [title name, description, H1]. The H1 defaults to the title
// name; set it when readers know the skill by its package name, so the title
// keeps that name and the H1 adds what the skill does.
const editorial = new Map([
  ['mattpocock/skills/tdd', ['Test-Driven Development', 'Build a feature or fix a bug with a test-first workflow. Review Matt Pocock’s TDD skill, source, license and installation steps.']],
  ['product-on-purpose/pm-skills/foundation-prioritized-action-plan', ['Prioritized Action Plan', 'Turn product notes into ranked actions, risks and supporting evidence. Review the source and install the foundation-prioritized-action-plan skill.']],
  ['alisa0808/vox-director/vox-director', ['Vox Director Video Creation', 'Turn a topic into a paper-collage explainer or ad with Vox Director. Review the script, voice, music and caption workflow using Atlas Cloud and FFmpeg.']],
  ['anthropics/skills/docx', ['Word Document Editing']],
  ['anthropics/skills/xlsx', ['Excel Spreadsheet Editing']],
  ['anthropics/skills/pptx', ['PowerPoint Presentations']],
  ['anthropics/skills/pdf', ['PDF Editing and Extraction']],
  ['anthropics/skills/webapp-testing', ['Web App Testing with Playwright']],
  ['anthropics/skills/mcp-builder', ['MCP Server Builder']],
  ['anthropics/skills/frontend-design', ['Frontend Design', 'Plan the visual direction and typography of a new or existing interface. Review Anthropic’s frontend design guidance and source files.']],
  ['obra/superpowers/brainstorming', ['Feature Brainstorming', 'Explore a feature or design before implementation. Read the brainstorming workflow in the Superpowers collection and review its installation steps.']],
  ['coreyhaines31/marketingskills/seo-audit', ['SEO Audit', 'Diagnose technical SEO issues and ranking problems on your site. Review the audit workflow, source and installation steps.']],
  ['coreyhaines31/marketingskills/ads', ['Paid Ad Campaigns']],
  ['coreyhaines31/marketingskills/aso', ['App Store Optimization']],
  ['coreyhaines31/marketingskills/cro', ['Conversion Rate Optimization', 'Review landing pages, pricing pages and lead forms for conversion barriers. Inspect the source and installation steps.']],
  ['coreyhaines31/marketingskills/offers', ['Offer Design', 'Design an offer around customer value, bonuses, pricing and a credible guarantee. Review the source and installation options.']],
  ['coreyhaines31/marketingskills/analytics', ['Analytics and Conversion Tracking']],
  ['zeropointrepo/youtube-skills/yt', ['YouTube Search and Transcripts']],
  ['github/awesome-copilot/prd', ['Product Requirements Document']],
  ['mattpocock/skills/pr', ['Pull Request Description', 'Write the body of a pull request with Matt Pocock’s PR skill. Read its instructions, license and installation steps.']],
  ['mattpocock/skills/grill-me', ['Grill Me', 'Type /grill-me and Claude Code interviews you about a plan or design before you build. See how the skill works, its license and how to install it.', 'Grill Me: Plan and Design Interview']],
  ['mattpocock/skills/grilling', ['Grilling', 'Test a plan or decision with numbered questions, each with a recommended answer. Read how Matt Pocock’s Grilling skill works and how to install it.', 'Grilling: Decision Stress Test']],
  ['mattpocock/skills/ask-matt', ['Choose an Engineering Workflow']],
  ['mattpocock/skills/wait-what', ['Rephrase an Explanation']],
  ['mattpocock/skills/to-spec', ['Conversation to Specification']],
  ['mattpocock/skills/to-tickets', ['Project Plan to Tickets']],
  ['mattpocock/skills/to-questionnaire', ['Decision Questionnaire']],
  ['swarmclawai/swarmvault/swarmvault', ['SwarmVault Knowledge Base']],
  ['swarmclawai/swarmclaw/swarmvault', ['SwarmVault Graph Queries']],
  ['leonxlnx/taste-skill/brandkit', ['Brand Kit', 'Compare logos, colors and type on a brand board. Find Brand Kit in the new imagegen-skills repository and review the original score.']],
  ['leonxlnx/taste-skill/imagegen-frontend-mobile', ['Mobile Frontend Image Generation', 'Plan an app screen or onboarding flow for iOS and Android. See how the mobile design skill works and where its publisher moved the files.']],
  ['leonxlnx/taste-skill/imagegen-frontend-web', ['Web Frontend Image Generation', 'Create a separate visual reference for each section of a website. Find the web design skill in imagegen-skills and check the original review.']],
  ['cloudflare/skills/web-perf', ['Web Performance Audit']],
]);

const words = new Map(('AI API AWS SDK CSS CI CLI CDK SQL SEO GEO UI UX ASR QA PDF PR GitHub GitLab TypeScript JavaScript ' +
  'YouTube OpenAI LinkedIn DevOps Next.js NestJS iOS macOS PostgreSQL MySQL NoSQL MCP RAG LLM HTML JSON CSV OAuth ' +
  'SaaS OKR GKE IAM TPU NFS SLO DNS GPU CPU TAO OCR VSS NVIDIA EDA GWS SWOT TAM SAM SOM AX DX ELI5 E-E-A-T GPT GraphQL CRM KPI SMS ' +
  'React Dockerfile CodeQL LangChain LangGraph Cloudflare GoVisit HyperFrames').split(' ').map(w => [w.toLowerCase().replace(/[.-]/g, ''), w]));
words.set('ab', 'A/B');
words.set('cpp', 'C++');
words.set('webapp', 'Web App');
words.set('modelarmor', 'Model Armor');
words.set('gmail', 'Gmail');
words.set('postgres', 'Postgres');
const small = new Set(['a', 'an', 'and', 'at', 'for', 'from', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
function taskName(row) {
  if (row.slug) return row.name;
  const override = editorial.get(row.id);
  if (override) return override[0];
  return row.name.replace(/^google-cloud-solution-/, 'google-cloud-').replace(/^gws-/, '')
    .split('-').map((w, i) => words.get(w) || (i && small.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
}

function publisher(row) {
  const owner = row.repo.split('/')[0];
  if (row.repo === 'mattpocock/skills') return 'Matt Pocock';
  if (row.repo === 'product-on-purpose/pm-skills') return 'PM Skills';
  if (!row.flags.includes('official')) return owner;
  return ({ anthropics: 'Anthropic', googleworkspace: 'Google Workspace', 'vercel-labs': 'Vercel',
    'google-labs-code': 'Google Labs', coderabbitai: 'CodeRabbit', 'neondatabase': 'Neon', 'trailofbits': 'Trail of Bits' })[owner] ||
    words.get(owner.toLowerCase()) || owner[0].toUpperCase() + owner.slice(1);
}

function titleFor(row, task, by) {
  // Suede's own skills have a product page on skills.suedeai.ai that owns the
  // skill's name. The listing's title says what the directory adds to it.
  if (row.slug) return [task + ' | Grade, Source and Install', task + ' | Grade and Source', task].find(t => t.length <= 60);
  const label = /\bSkills?$/.test(task) ? task : task + ' Skill';
  return [label + ' for Claude Code | ' + by, label + ' for Claude Code', label + ' | ' + by, label, task]
    .find(t => t.length <= 60);
}

// Use the reviewed snippet where one exists. The lighter template has only a
// score snippet, so expose the actual task from the public catalog instead.
function descriptionFor(row, by, original) {
  if (row.source_status === 'replacement' && row.id === 'apollographql/skills/apollo-connectors') {
    return 'Apollo recommends GraphOS Factory for new Connectors subgraphs. Compare its setup with the original Apollo Connectors skill review.';
  }
  if (row.source_status && !['moved', 'replacement'].includes(row.source_status)) {
    const name = taskName(row);
    const note = ({
      unavailable: 'The original repository was unavailable at the last check. Read the archived assessment.',
      historical: 'Compare the assessed files with the current repository before choosing a version.',
      legacy: 'Review the legacy skill and see the current LangChain setup guide.',
      retired: 'See the original review and the publisher’s retirement notes.',
    })[row.source_status];
    if (note) return [name + ' by ' + by + '. ' + note, name + '. ' + note,
      name + '. Check the archived review and publisher history for this agent skill.'].find(s => s.length >= 70 && s.length <= 155) || original;
  }
  const custom = editorial.get(row.id)?.[1];
  if (custom) return custom;
  if (row.slug) return `See how ${row.name} scored ${row.score}/100 (${row.grade}) on the Suede Skill Check, read the source and ${row.license} license, and install it in Claude Code or Codex.`;
  if (row.source_status === 'replacement') {
    const name = taskName(row);
    const replacement = row.publisher_setup_url.split('/').at(-1);
    const description = name + ' was retired by ' + by + '. Review the original score and the publisher’s recommended replacement, ' + replacement + '.';
    if (description.length <= 155) return description;
  }
  if (row.flags.includes('full-page')) return original;
  const text = row.description.replace(/^When the user wants help with /, 'Get help with ').replace(/^When the user wants to ([a-z])/, (_, c) => c.toUpperCase())
    .replace(/^Use when the user wants to ([a-z])/, (_, c) => c.toUpperCase())
    .replaceAll('`', '').replace(/\s+/g, ' ').trim();
  // A catalog excerpt can already end in an ellipsis. Use a complete
  // sentence before it if possible, retaining the omission otherwise.
  const sentence = fitSentences(text, text.endsWith('…') ? Math.min(155, text.length - 1) : 155);
  // A short first sentence leaves room in the snippet: add the facts the
  // listing itself states (score, license, publisher), longest fit first.
  if (sentence && sentence.length >= 70) {
    if (sentence.length >= 110) return sentence;
    const score = `Scores ${row.score}/100 on the Suede Skill Check`;
    const license = /^See /.test(row.license) ? '' : `${row.license} license, `;
    return [`${sentence} ${score}. ${license ? license[0].toUpperCase() + license.slice(1) : ''}${license ? 'from' : 'From'} ${by}.`,
      `${sentence} ${score}, from ${by}.`, `${sentence} ${score}.`, `${sentence} From ${by}.`]
      .find(s => s.length <= 155) || sentence;
  }
  if (sentence) {
    const credit = sentence + ' Review the source, license and installation steps from ' + by + '.';
    const scored = sentence + ' Scores ' + row.score + '/100 on the Suede Skill Check. Review the source, license and installation steps from ' + by + '.';
    if (scored.length <= 155) return scored;
    return credit.length <= 155 ? credit : sentence + ' Check the source, license and setup steps.';
  }
  // Never present a cut-off clause as a complete claim.
  return text.slice(0, 154).replace(/\s+\S*$/, '').replace(/[,.;:–— -]+$/, '') + '…';
}

function navigation(row) {
  const links = [`<a href="/${row.category}/">${esc(category.get(row.category))}</a>`];
  for (const id of row.topics.slice(0, 3)) {
    links.push(`<a href="/topics/${id}/">${esc(topics.get(id))}</a>`);
  }
  return `<p class="muted">Package <code>${esc(row.id.split('/').at(-1))}</code> &middot; Browse ${links.join(' &middot; ')}</p>`;
}

// Turn the existing sampled file list into links to the assessed revision.
// Never invent an example, point at a floating branch or link a parent path.
function linkFiles(html) {
  const revision = html.match(/Source revision: <a href="(https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/[a-f0-9]{40}\/[^"]*?)SKILL\.md"/)?.[1];
  if (!revision) return html;
  return html.replace(/<ul class="file-list">[\s\S]*?<\/ul>/, list =>
    list.replace(/<code>([\w./ -]+)<\/code>/g, (code, file) => {
      const parts = file.split('/');
      if (parts.some(p => !p || p === '.' || p === '..')) return code;
      return `<a href="${revision}${parts.map(encodeURIComponent).join('/')}">${code}</a>`;
    }));
}

const listings = new Map(index.filter(row => row.full).map(row => [row.id + '/index.html', row]));
// Keep the editorial choice separate from the worked-example comparison.
// A new publisher revision must be reviewed before the text can return.
function addChoice(rel, html) {
  const id = rel.replace(/\/index\.html$/, '');
  const choice = choices[id];
  if (!choice) return html;
  const source = listings.get(id.replace(/\/alternatives$/, '') + '/index.html');
  const target = listings.get(choice.related.replace(/\/alternatives$/, '') + '/index.html');
  if (!source || !target) return html;
  const revision = catalog.repos[source.repo]?.commit_sha;
  if (!revision || !choice.source.startsWith('https://github.com/' + source.repo + '/blob/' + revision + '/')) return html;
  const section = `<section class="panel" id="task-choice" aria-labelledby="task-choice-title">
      <h2 id="task-choice-title">${esc(choice.heading)}</h2>
      <p>${esc(choice.body)}</p>
      <p><a href="/${esc(choice.related)}/">${esc(choice.label)}</a> · <a href="${esc(choice.source)}">Read the reviewed instructions</a></p>
    </section>`;
  const lead = id.endsWith('/alternatives') ? /<p class="answer" id="answer">[\s\S]*?<\/p>/ : /<p class="lead">[\s\S]*?<\/p>/;
  return html.replace(lead, text => text + '\n' + section);
}

export function renderListing(rel, html) {
  html = addChoice(rel, html);
  const row = listings.get(rel);
  if (!row) return html;
  const task = taskName(row), by = publisher(row);
  const heading = (!row.slug && editorial.get(row.id)?.[2]) || task;
  const title = titleFor(row, task, by);
  if (!title) throw new Error('No title fits ' + row.id);
  let description;
  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, open, body, close) => {
    const page = JSON.parse(body);
    if (page['@type'] !== 'WebPage' || page.mainEntity?.name !== row.name) throw new Error('Unexpected listing ' + rel);
    description = descriptionFor(row, by, page.description);
    page.name = title;
    page.description = description;
    return open + JSON.stringify(page, null, 2).replaceAll('<', '\\u003c') + close;
  });
  if (!description) throw new Error('Missing listing description ' + rel);
  html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + esc(title) + '</title>')
    .replace(/(<meta (?:property|name)="(?:og:|twitter:)?(title|description)" content=")[^"]*"/g,
      (_, start, key) => start + esc(key === 'title' ? title : description) + '"')
    .replace(/<h1>[^<]* <span class="h1-sub">/, () => `<h1>${esc(heading)} <span class="h1-sub">`)
    .replace(/<p class="lead">[\s\S]*?<\/p>/, lead => lead + '\n' + navigation(row));
  const guide = examples[row.id];
  if (guide) {
    // On a source update, require a new editorial check before publishing.
    const source = html.match(/Source revision: <a href="([^"]+)"/)?.[1];
    if (!source || !guide.source.startsWith(source.replace(/SKILL\.md$/, ''))) {
      throw new Error('Recheck publisher example after source revision change: ' + row.id);
    }
    const example = `<section class="panel" id="publisher-example" aria-labelledby="publisher-example-title">
      <h2 id="publisher-example-title">Worked example</h2>
      <p><strong>Input</strong><br>${esc(guide.input)}</p>
      <p><strong>Expected output</strong><br>${esc(guide.output)}</p>
      <p><a href="${esc(guide.source)}">Read the publisher’s example on GitHub</a></p>
    </section>`;
    html = html.replace('<section class="panel badge-panel" id="badge"', badge => example + '\n' + badge);
  }
  return linkFiles(html);
}
