// The search index distinguishes published pages from repository fragments.
// Use only published URLs and topic assignments for the standalone site.
import examples from '../../directory/editorial/listing-examples.json' with { type: 'json' };
import index from '../../docs/directory/search-index.json' with { type: 'json' };
import taxonomy from '../../directory/topics.json' with { type: 'json' };
import categories from '../../directory/categories.json' with { type: 'json' };
import { fitSentences } from './metadata.mjs';

const topics = new Map(taxonomy.topics.map(t => [t.id, t.name]));
const category = new Map(categories.map(c => [c.slug, c.title]));
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// Expand ambiguous names against the specific publisher's listing. Keep the
// actual package names in the index, SoftwareSourceCode node and CLI examples.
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
  ['mattpocock/skills/grill-me', ['Plan and Design Interview']],
  ['mattpocock/skills/grilling', ['Decision Stress Test']],
  ['mattpocock/skills/ask-matt', ['Choose an Engineering Workflow']],
  ['mattpocock/skills/wait-what', ['Rephrase an Explanation']],
  ['mattpocock/skills/to-spec', ['Conversation to Specification']],
  ['mattpocock/skills/to-tickets', ['Project Plan to Tickets']],
  ['mattpocock/skills/to-questionnaire', ['Decision Questionnaire']],
  ['swarmclawai/swarmvault/swarmvault', ['SwarmVault Knowledge Base']],
  ['swarmclawai/swarmclaw/swarmvault', ['SwarmVault Graph Queries']],
  ['leonxlnx/taste-skill/brandkit', ['Brand Kit', 'Brand Kit moved to Leonxlnx/imagegen-skills. Read the original source and license before using the new repository.']],
  ['leonxlnx/taste-skill/imagegen-frontend-mobile', ['Mobile Frontend Image Generation', 'Mobile frontend image generation moved to Leonxlnx/imagegen-skills. Check the source and installation details before switching repositories.']],
  ['leonxlnx/taste-skill/imagegen-frontend-web', ['Web Frontend Image Generation', 'Web frontend image generation moved to Leonxlnx/imagegen-skills. Review the original source and license before switching repositories.']],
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
  if (row.slug) return task;
  const label = /\bSkills?$/.test(task) ? task : task + ' Skill';
  return [label + ' for Claude Code | ' + by, label + ' for Claude Code', label + ' | ' + by, label, task]
    .find(t => t.length <= 60);
}

// Use the reviewed snippet where one exists. The lighter template has only a
// score snippet, so expose the actual task from the public catalog instead.
function descriptionFor(row, by, original) {
  const custom = editorial.get(row.id)?.[1];
  if (custom) return custom;
  if (row.flags.includes('full-page')) return original;
  const text = row.description.replace(/^When the user wants help with /, 'Get help with ').replace(/^When the user wants to ([a-z])/, (_, c) => c.toUpperCase())
    .replace(/^Use when the user wants to ([a-z])/, (_, c) => c.toUpperCase())
    .replaceAll('`', '').replace(/\s+/g, ' ').trim();
  // A catalog excerpt can already end in an ellipsis. Use a complete
  // sentence before it if possible, retaining the omission otherwise.
  const sentence = fitSentences(text, text.endsWith('…') ? Math.min(155, text.length - 1) : 155);
  if (sentence && sentence.length >= 70) return sentence;
  if (sentence) {
    const credit = sentence + ' Review the source, license and installation steps from ' + by + '.';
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
export function renderListing(rel, html) {
  const row = listings.get(rel);
  if (!row) return html;
  const task = taskName(row), by = publisher(row);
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
    .replace(/<h1>[^<]* <span class="h1-sub">/, () => `<h1>${esc(task)} <span class="h1-sub">`)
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
