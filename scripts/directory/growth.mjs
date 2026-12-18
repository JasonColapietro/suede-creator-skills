// Evidence-backed discovery surfaces. All values come from the saved dataset;
// these pages never imply a fresh scan, runtime test or editorial endorsement.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { isFirstParty } from './task-pages.mjs';
import { starGains, validateStars } from './github-stars.mjs';
import { loadBreakoutHistory, renderRisingArchive, ARCHIVE_PATH, ARCHIVE_TITLE } from './rising-archive.mjs';

export function comparisonPairs(topics, installsFor, limit = 50, retained = null, skills = []) {
  const candidates = new Map();
  for (const t of topics) {
    const rows = t.rows.filter(s => !isFirstParty(s))
      .sort((a, b) => (installsFor(b)?.installs || 0) - (installsFor(a)?.installs || 0) || b.score - a.score || a.id.localeCompare(b.id)).slice(0, 5);
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      if (rows[i].repo === rows[j].repo) continue;
      const [a, b] = [rows[i], rows[j]].sort((x, y) => x.id.localeCompare(y.id));
      const key = `${a.id}|${b.id}`;
      if (!candidates.has(key)) candidates.set(key, { a, b, topics: [], demand: Math.min(installsFor(a)?.installs || 0, installsFor(b)?.installs || 0) });
      candidates.get(key).topics.push(t.topic);
    }
  }
  let chosen = [...candidates.values()].sort((a, b) => b.demand - a.demand || a.a.id.localeCompare(b.a.id) || a.b.id.localeCompare(b.b.id)).slice(0, limit);
  if (retained) {
    const byId = new Map(skills.map(s => [s.id, s]));
    const topicById = new Map(topics.map(t => [t.topic.id, t.topic]));
    chosen = retained.map(p => ({ a: byId.get(p.skills[0]), b: byId.get(p.skills[1]),
      topics: p.topics.map(id => topicById.get(id) || { id, name: id.replaceAll('-', ' ') }) }))
      .filter(p => p.a && p.b && !isFirstParty(p.a) && !isFirstParty(p.b));
  }
  return chosen
    .map(p => ({ ...p, slug: `${p.a.slug.slice(0, 35)}-vs-${p.b.slug.slice(0, 35)}-${createHash('sha256').update(`${p.a.id}|${p.b.id}`).digest('hex').slice(0, 8)}` }));
}


// The machine-readable weekly feed agents read for personal briefings: what
// moved in the recorded week, by topic, plus new listings and repository stars.
// Every figure comes from the saved snapshots; nothing is fetched at build time.
export function weeklyFeed({ skills, topics, installsFor, installsDate, generated, stars, href }) {
  const third = skills.filter(s => !isFirstParty(s));
  const week = s => { const w = installsFor(s)?.weekly; return w && w.length >= 2 ? { last: w.at(-1), prev: w.at(-2) } : null; };
  const pct = (a, b) => (b > 0 ? Math.round((a - b) / b * 100) : null);
  const card = s => ({ id: s.id, name: s.display_name || s.name, repo: s.repo, description: String(s.description || '').slice(0, 220), score: s.score, grade: s.grade, category: s.category,
    topics: topicIds.get(s.id) || [], license: s.license, cost_lane: s.lane, listing: href(s), ...(week(s) ? { weekly_installs: week(s).last, change_pct: pct(week(s).last, week(s).prev) } : {}) });
  const topicIds = new Map(); for (const t of topics) for (const s of t.rows) topicIds.set(s.id, [...(topicIds.get(s.id) || []), t.topic.id]);
  const moving = third.filter(week);
  const topicRows = topics.map(t => {
    const rows = t.rows.filter(s => !isFirstParty(s));
    const w = rows.filter(week); const last = w.reduce((n, s) => n + week(s).last, 0), prev = w.reduce((n, s) => n + week(s).prev, 0);
    const best = [...rows].sort((a, b) => b.score - a.score || (installsFor(b)?.installs || 0) - (installsFor(a)?.installs || 0) || a.id.localeCompare(b.id)).slice(0, 3);
    return { id: t.topic.id, name: t.topic.name, skills: rows.length, weekly_installs: last, change_pct: pct(last, prev), best: best.map(s => s.id) };
  }).filter(t => t.skills).sort((a, b) => b.weekly_installs - a.weekly_installs || a.id.localeCompare(b.id));
  const newest = [...third].filter(s => s.listed_since).sort((a, b) => b.listed_since.localeCompare(a.listed_since) || b.score - a.score).slice(0, 50);
  const g = stars ? starGains(stars) : null;
  const repoStars = g ? Object.entries(g.repos).filter(([r]) => !isFirstParty({ repo: r })).map(([repo, v]) => ({ repo, ...v }))
    .sort((a, b) => (b.gained ?? -1) - (a.gained ?? -1) || b.stars - a.stars) : [];
  const ids = new Set([...moving.map(s => s.id), ...newest.map(s => s.id), ...topicRows.flatMap(t => t.best)]);
  return {
    star: 'https://github.com/JasonColapietro/suede-creator-skills',
    about: 'Weekly feed of the Suede Skills Directory for agents and newsletters. Suede is excluded from every list. Quality scores measure published files, not runtime or security.',
    quality_snapshot: generated, install_snapshot: installsDate || null, install_source: 'https://github.com/vercel-labs/skills',
    stars_snapshot: g?.date || null, stars_since: g?.since || null,
    rising: [...moving].sort((a, b) => week(b).last - week(a).last || a.id.localeCompare(b.id)).slice(0, 25).map(s => s.id),
    climbing: moving.filter(s => week(s).last >= 1000 && week(s).prev > 0).sort((a, b) => pct(week(b).last, week(b).prev) - pct(week(a).last, week(a).prev) || a.id.localeCompare(b.id)).slice(0, 25).map(s => s.id),
    new_listings: newest.map(s => s.id),
    topics: topicRows,
    repositories: repoStars,
    skills: Object.fromEntries(third.filter(s => ids.has(s.id)).sort((a, b) => a.id.localeCompare(b.id)).map(s => [s.id, card(s)])),
  };
}

// Visible Q&A and its FAQPage node from the same strings, as on the browse pages.
function faqParts(here, faq, esc, url) {
  return {
    html: `<section class="panel faq" aria-labelledby="faq-title"><h2 id="faq-title">Questions and answers</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</section>`,
    ld: { '@context': 'https://schema.org', '@type': 'FAQPage', '@id': `${url(here)}#faq`, mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  };
}

export function renderGrowth(c) {
  const { root, files, data, page, crumbs, rel, url, esc, fmt, setKeywords, pageDate, publisher, directoryRef,
    skillPath, listingTarget, reportPanel, qualityBadgeBlock, listingActions, installSection, factsTable, skillTitle, servicesCta, publisherClaim,
    installsFor, installsDate, topics, comparisonPlan, newsletter, skillReport, h } = c;
  const name = s => s.display_name || s.name;
  const link = (here, s) => `<a href="${rel(here, listingTarget(s).replace('https://skills.suedeai.ai/', ''))}">${esc(name(s))}</a>`;
  const reportLink = (here, s) => `<a href="${rel(here, `${skillPath(s)}report.json`)}">Score report</a>`;
  const table = (heads, rows) => `<div class="table-wrap"><table class="checks"><thead><tr>${heads.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function emit({ here, title, description, heading = title, body, trail = [], mainEntity, type = 'WebPage', keywords, h1Html, extraLd = [], partOf = directoryRef }) {
    const bc = crumbs(here, [['directory/', 'Directory'], ...trail, [null, heading]]);
    files.set(`${here}index.html`, page({ here, title, description, keywords: setKeywords(here, keywords || [heading.toLowerCase(), 'graded agent skills', 'Suede Skills Directory']),
      h1Html: h1Html || `<div class="eyebrow">Suede Skills Directory</div><h1>${esc(heading)}</h1>`, body: `${bc.html}\n${body}`,
      jsonld: [{ '@context': 'https://schema.org', '@type': type, '@id': `${url(here)}#page`, name: title, description, url: url(here), dateModified: pageDate, publisher, isPartOf: partOf,
        breadcrumb: { '@id': `${url(here)}#breadcrumb` }, ...(mainEntity ? { mainEntity } : {}) }, bc.ld, ...extraLd],
      footerNote: `Published by Suede from the ${esc(data.generated)} directory snapshot. Source repositories belong to their publishers.`,
    }));
  }

  const faqSection = (here, faq) => faqParts(here, faq, esc, url);

  // Compact listings: skills with a review page built from the snapshot's
  // compact record. They carry the same directory summary, facts and
  // before-you-install blocks as full pages, from the fields that record holds.
  for (const s of data.skills.filter(s => s.full_page && !s.featured)) {
    const here = skillPath(s);
    const title = skillTitle(s);
    const cat = h.catOf(s);
    const description = `${name(s)} by ${s.owner}: ${s.score}/100 (${s.grade}). Read the score breakdown, source, license and installation route.`;
    const meta = description.length > 160 ? `${name(s).slice(0, 65)}: ${s.score}/100 (${s.grade}). ${s.repo.slice(0, 45)}. Read the score, license and source report.` : description;
    const faq = h.skillFaq(here, s);
    emit({ here, title, description: meta, heading: name(s), partOf: h.directorySite, extraLd: [faq.ld],
      keywords: [`${s.name} skill by ${s.repo}`, `${cat.short} agent skills`, "agent skill assessment"], trail: [[`directory/${s.category}/`, cat.title], ...h.repoTrail(s)],
      h1Html: `<div class="eyebrow">Agent skill &middot; ${esc(cat.label)} &middot; ${esc(s.owner)}</div><h1>${esc(name(s))} <span class="h1-sub">agent skill by ${esc(s.owner)}</span></h1>${listingActions}`,
      body: `<p class="lead">${esc(s.route?.intro || s.description)}</p>${s.route ? `\n<p><a href="#install-title">${s.route.kind === "replacement" ? "See the replacement" : "Check the source update"}</a></p>` : ""}
${h.summary(here, s)}
      <section class="panel" aria-labelledby="facts-title">
        <h2 id="facts-title">At a glance</h2>
${h.facts(here, s)}
        <p>${s.route?.kind === 'unavailable' ? '<a href="#install-title">Check source availability</a>' : `<a href="${esc(s.skill_md_url)}">Read the publisher’s SKILL.md</a>`}</p>
      </section>
${h.before(s)}
<section class="panel" id="check"><h2>Suede Skill Check: ${s.score}/100 · ${s.grade}</h2>${reportPanel(here, s)}
${table(['Component', 'Points earned', 'Available'], s.score_parts.map(p => [esc(p.label), p.points, p.max]))}
<p>The published score is capped at 99. It measures the published files, documentation and maintenance signals. Security scan: not scanned. This assessment does not include a runtime test or a full installation-dependency review.</p></section>
${qualityBadgeBlock(here, s)}
${installSection(here, s)}
${h.strengths(s)}
${faq.html}
${h.similar(here, s)}
${h.siblings(here, s)}
${servicesCta("skill", s.category, here, { compact: true, publisher: publisherClaim(here) })}
<section class="panel"><h2>Compare skills for this task</h2><p><a href="${rel(here, `directory/${s.category}/`)}">Browse ${esc(cat.lower)} skills</a> or <a href="${rel(here, 'directory/compare/')}">compare scores side by side</a>.</p></section>`,
      mainEntity: { '@type': 'SoftwareSourceCode', name: name(s), description: s.description, ...(s.route?.kind === 'unavailable' ? { license: s.license } : { codeRepository: s.folder_url, license: s.license_url }), programmingLanguage: 'Markdown' },
    });
  }

  // Saved comparisons. Every row and sentence is read from the two skills'
  // snapshot records, so the page states where the pair actually differs.
  const comparisonTitles = new Set();
  const pairLinks = comparisonPlan.map(p => [p, `directory/compare/skills/${p.slug}/`]);
  const pairsFor = s => pairLinks.filter(([p]) => p.a.id === s.id || p.b.id === s.id);
  const kindsOf = s => [s.has_references && 'references', s.has_scripts && 'scripts', s.has_assets && 'assets or templates'].filter(Boolean);
  const credsOf = s => [...new Set([...(s.install?.env_read || []), ...(s.install?.env_docs || [])])];
  const scriptsOf = s => Object.values(s.install?.langs || {}).reduce((n, x) => n + x, 0);
  const codes = xs => xs.map(x => `<code>${esc(x)}</code>`).join(', ');
  for (const [p, here] of pairLinks) {
    const { a, b } = p;
    const heading = `${name(a)} vs ${name(b)}`;
    const baseTitle = `${name(a).slice(0, 25)} vs ${name(b).slice(0, 25)}`;
    // Lead with the pair people search for, then say what the page is.
    let title = [`${baseTitle}: Skill Comparison`, `${baseTitle} Skills Compared`, `${baseTitle} Compared`, baseTitle].find(t => t.length <= 60);
    if (comparisonTitles.has(title.toLowerCase())) title = `${name(a).slice(0, 16)} vs ${name(b).slice(0, 16)}: ${a.owner.slice(0, 16)}`;
    if (comparisonTitles.has(title.toLowerCase())) throw new Error(`Duplicate comparison title: ${title}`);
    comparisonTitles.add(title.toLowerCase());
    const both = fn => [fn(a), fn(b)];
    const installed = both(s => installsFor(s)?.installs ?? null);
    const flagsOnly = (x, y) => x.flags.filter(f => f !== 'full-page' && !y.flags.includes(f)).map(f => h.flagLabel(f));
    const better = (x, y) => x.score_parts.filter((part, i) => part.points > y.score_parts[i].points).map(part => `${part.label.toLowerCase()} (${part.points} vs ${y.score_parts.find(q => q.id === part.id).points})`);
    const diffs = [];
    diffs.push(a.score === b.score ? `Both skills score ${a.score}/100, grade ${a.grade}, on the Suede Skill Check.`
      : `${name(a.score > b.score ? a : b)} scores ${Math.max(a.score, b.score)}/100 and ${name(a.score > b.score ? b : a)} scores ${Math.min(a.score, b.score)}/100, a ${Math.abs(a.score - b.score)}-point difference on the Suede Skill Check.`);
    for (const [x, y] of [[a, b], [b, a]]) { const w = better(x, y); if (w.length) diffs.push(`${name(x)} earns more points for ${h.listPhrase(w)}.`); }
    diffs.push(a.license === b.license ? `Both are published under ${a.license}.` : `${name(a)} is published under ${a.license}; ${name(b)} under ${b.license}.`);
    if (a.lane !== b.lane) diffs.push(`They sit in different cost lanes: ${name(a)} is listed as ${h.laneLabel(a.lane).toLowerCase()}, ${name(b)} as ${h.laneLabel(b.lane).toLowerCase()}.`);
    if (a.body_words !== b.body_words) { const [x, y] = a.body_words > b.body_words ? [a, b] : [b, a]; diffs.push(`${name(x)} has the longer SKILL.md: ${fmt(x.body_words)} words against ${fmt(y.body_words)}.`); }
    if (a.file_count !== b.file_count) { const [x, y] = a.file_count > b.file_count ? [a, b] : [b, a]; diffs.push(`${name(x)} ships ${h.plural(x.file_count, 'file')}${kindsOf(x).length ? `, including ${h.listPhrase(kindsOf(x))}` : ''}; ${name(y)} ships ${h.plural(y.file_count, 'file')}${kindsOf(y).length ? `, including ${h.listPhrase(kindsOf(y))}` : ''}.`); }
    for (const [x, y] of [[a, b], [b, a]]) { const only = flagsOnly(x, y); if (only.length) diffs.push(`Only ${name(x)} carries these capability flags: ${h.listPhrase(only)}.`); }
    if (installed[0] !== null && installed[1] !== null && installed[0] !== installed[1]) { const [x, y] = installed[0] > installed[1] ? [a, b] : [b, a]; diffs.push(`${name(x)} has more recorded CLI installs: ${fmt(installsFor(x).installs)} against ${fmt(installsFor(y).installs)}.`); }
    const hasInstall = a.install && b.install;
    const installCell = s => h.installCommand(s) ? `<code>${esc(h.installCommand(s))}</code>` : `Publisher route, shown on ${link(here, s)}`;
    const rows = [
      ['Listing', link(here, a), link(here, b)],
      ['Publisher', ...both(s => `${esc(h.publisherName(s.owner, s.official))}${s.official ? ' <span class="tag">Official</span>' : ''}`)],
      ['Repository', ...both(s => h.repoLink(here, s))],
      ['Task', esc(a.description), esc(b.description)],
      ['Category', ...both(s => `<a href="${rel(here, `directory/${s.category}/`)}">${esc(h.catOf(s).title)}</a>`)],
      ['Topics', ...both(s => h.topicLinks(here, s) || 'None assigned')],
      ['Quality score', `${a.score}/100 · ${a.grade}`, `${b.score}/100 · ${b.grade}`],
      ['License', ...both(s => `<a href="${esc(s.license_url)}" target="_blank" rel="noopener">${esc(s.license)}</a>`)],
      ['Cost lane', ...both(s => `<a href="${rel(here, `directory/pricing/${s.lane}/`)}">${esc(h.laneLabel(s.lane))}</a>`)],
      ['Capabilities', ...both(s => esc(s.flags.filter(f => f !== 'full-page').map(h.flagLabel).join(', ')) || 'None flagged')],
      ['Tool permissions declared', ...both(s => s.allowed_tools ? `<code>${esc(s.allowed_tools.slice(0, 160))}</code>` : 'None declared')],
      ...(a.compatibility || b.compatibility ? [['Compatibility, from SKILL.md', ...both(s => s.compatibility ? esc(s.compatibility.slice(0, 200)) : 'None declared')]] : []),
      ['SKILL.md', ...both(s => `${h.plural(s.body_lines, 'line')}, ${h.plural(s.body_words, 'word')}`)],
      ['Bundled files', ...both(s => `${h.plural(s.file_count, 'file')}${kindsOf(s).length ? `, including ${kindsOf(s).join(', ')}` : ''}`)],
      ...(hasInstall ? [
        ['Bundled scripts', ...both(s => scriptsOf(s) ? h.plural(scriptsOf(s), 'script file') : 'None')],
        ['Credentials named', ...both(s => credsOf(s).length ? codes(credsOf(s).slice(0, 4)) + (credsOf(s).length > 4 ? ` and ${credsOf(s).length - 4} more` : '') : 'None named')],
        ['Outside hosts', ...both(s => (s.install.hosts || []).length ? codes(s.install.hosts.slice(0, 3)) : s.install.net ? 'HTTP client or cloud SDK' : 'None')],
        ['MCP server', ...both(s => s.install.mcp || (s.install.mcp_tools || []).length ? 'Yes' : 'No')],
      ] : []),
      ['Install', installCell(a), installCell(b)],
      ['Recorded installs', installsFor(a) ? fmt(installsFor(a).installs) : 'Not recorded', installsFor(b) ? fmt(installsFor(b).installs) : 'Not recorded'],
      ['Last repository commit', ...both(s => esc(h.longDate(s.commit_date)))],
      ['Listed since', ...both(s => esc(h.longDate(s.listed_since)))],
      ['Report', reportLink(here, a), reportLink(here, b)],
    ];
    const higher = a.score === b.score ? null : a.score > b.score ? a : b;
    const faq = faqSection(here, [
      [`Which scores higher, ${name(a)} or ${name(b)}?`, `${diffs[0]}${higher && better(higher, higher === a ? b : a).length ? ` ${name(higher)} earns more points for ${h.listPhrase(better(higher, higher === a ? b : a))}.` : ''} The score measures the published files, not runtime behavior.`],
      [`What licenses do ${name(a)} and ${name(b)} use?`, `${name(a)} is published by ${h.publisherName(a.owner, a.official)} under ${a.license}. ${name(b)} is published by ${h.publisherName(b.owner, b.official)} under ${b.license}. The directory lists ${name(a)} as ${h.laneLabel(a.lane).toLowerCase()} and ${name(b)} as ${h.laneLabel(b.lane).toLowerCase()}.`],
      [`How do I install ${name(a)} or ${name(b)}?`, [a, b].map(s => h.installCommand(s) ? `For ${name(s)}, run: ${h.installCommand(s)}.` : `${name(s)} follows its publisher's install route, shown on its listing.`).join(' ') + ' Read each SKILL.md before you install.'],
      ...(installed[0] !== null && installed[1] !== null ? [[`Which is installed more often?`, `The Vercel Skills CLI recorded ${fmt(installed[0])} installs of ${name(a)} and ${fmt(installed[1])} of ${name(b)}, read on ${installsDate}. The directory measures no installs of its own.`]] : []),
      ...(hasInstall ? [[`Do ${name(a)} and ${name(b)} need credentials or an MCP server?`, [a, b].map(s => { const needs = [credsOf(s).length ? `names ${h.listPhrase(credsOf(s).slice(0, 4))}` : '', s.install.mcp || (s.install.mcp_tools || []).length ? 'uses an MCP server' : '', (s.install.hosts || []).length ? `calls ${h.listPhrase(s.install.hosts.slice(0, 3))}` : s.install.net ? 'uses an HTTP client or cloud SDK' : ''].filter(Boolean); return needs.length ? `${name(s)} ${h.listPhrase(needs)}.` : `${name(s)} names no credential, MCP server or outside host in its files.`; }).join(' ')]] : []),
    ]);
    const others = [...new Map([...pairsFor(a), ...pairsFor(b)].filter(([q]) => q !== p).map(x => [x[1], x])).values()].slice(0, 8);
    const alts = [a, b].map(s => h.altLink(here, s)).filter(Boolean);
    emit({ here, title: title.length < 20 ? `${title} skills` : title, description: `Compare ${name(a).slice(0, 35)} and ${name(b).slice(0, 35)}: quality scores, licenses, install routes and component evidence from the directory.`, heading, keywords: [`${p.a.id} vs ${p.b.id}`, "compare agent skills", "agent skill quality"],
      trail: [['directory/compare/', 'Compare']], partOf: h.directorySite, extraLd: [faq.ld],
      mainEntity: { '@type': 'ItemList', '@id': `${url(here)}#list`, name: heading, numberOfItems: 2, itemListElement: [a, b].map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: name(s), url: listingTarget(s) })) },
      body: `<p class="lead">A comparison selected for ${esc(p.topics.map(t => t.name).join(', '))}. Compare the task description and license first, then use the score breakdown to inspect their published files.</p>
<p>Quality snapshot: ${esc(data.generated)}. Install counts: the Vercel Skills CLI, ${esc(installsDate || 'unavailable')}. This pair was selected from shared topics and recorded installs; it is not a claim about joint search volume.</p>
<section class="panel"><h2>At a glance</h2>${table(['Evidence', `${name(a)} (${a.repo})`, `${name(b)} (${b.repo})`], rows)}</section>
<section class="panel" id="differences"><h2>How ${esc(name(a))} and ${esc(name(b))} differ</h2><ul>${diffs.map(d => `<li>${esc(d)}</li>`).join('')}</ul></section>
<section class="panel"><h2>Where the scores differ</h2>${table(['Component', name(a), name(b)], a.score_parts.map((part, i) => [esc(part.label), `${part.points} / ${part.max}`, `${b.score_parts[i].points} / ${part.max}`]))}
<p>${a.score === b.score ? 'Both skills have the same total score.' : `${esc(name(a.score > b.score ? a : b))} has the higher structural-quality score by ${Math.abs(a.score - b.score)} points.`} Use the task descriptions above to judge fit. These scores do not measure runtime performance or security.</p></section>
<section class="panel"><h2>Inspect before installing</h2><p>${link(here, a)} and ${link(here, b)} link to their publishers, licenses and installation routes. Read the source before giving either skill access to your project.</p></section>
${faq.html}
<section class="panel"><h2>Keep comparing</h2><div class="links">${[...alts, ...others.map(([q, there]) => `<a class="link-row" href="${rel(here, there)}"><b>${esc(name(q.a))} vs ${esc(name(q.b))}</b><span>${esc(q.topics[0].name)}</span></a>`),
  ...p.topics.slice(0, 3).map(t => h.topicRow(here, t)).filter(Boolean)].join('')}<a class="link-row" href="${rel(here, 'directory/compare/')}"><b>All saved comparisons</b><span>Or pick any two skills and compare them side by side</span></a></div></section>`,
    });
  }
  files.set('directory/comparisons.json', JSON.stringify(pairLinks.map(([p, here]) => ({ skills: [p.a.id, p.b.id], topics: p.topics.map(t => t.id), href: `/${here}`, snapshot: data.generated })), null, 2) + '\n');

  const here = 'directory/state-of-agent-skills/';
  const thirdParty = data.skills.filter(s => !isFirstParty(s));
  const grades = Object.fromEntries(['A', 'B', 'C', 'D'].map(g => [g, thirdParty.filter(s => s.grade === g).length]));
  const pct = n => (100 * n / thirdParty.length).toFixed(1);
  const laneLabel = id => ({ 'free-open-source': 'Free and open source', 'free-with-service': 'Free skill, needs a service', noncommercial: 'Non-commercial license', restricted: 'Restricted license' }[id] || id);
  const counts = key => Object.entries(thirdParty.reduce((acc, s) => { acc[s[key]] = (acc[s[key]] || 0) + 1; return acc; }, {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const components = thirdParty[0]?.score_parts.map((p, i) => ({ name: p.label, max: p.max, missing: thirdParty.filter(s => s.score_parts[i].points < p.max).length,
    lost: thirdParty.reduce((n, s) => n + p.max - s.score_parts[i].points, 0) })).sort((a, b) => b.lost - a.lost) || [];
  const popular = [...thirdParty].filter(s => installsFor(s)).sort((a, b) => installsFor(b).installs - installsFor(a).installs || a.id.localeCompare(b.id)).slice(0, 10);
  const top = [...thirdParty].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, 10);
  const overlap = popular.filter(s => top.some(t => t.id === s.id)).length;
  const stats = { snapshot: data.generated, install_snapshot: installsDate, scope: 'Third-party listed skills; Suede excluded', total: thirdParty.length, grades, cost_lanes: counts('lane'), categories: counts('category'), components, top_ten_overlap: overlap };
  files.set(`${here}data.json`, JSON.stringify(stats, null, 2) + '\n');
  files.set(`${here}grades.csv`, 'grade,skills,percent\n' + Object.entries(grades).map(([g, n]) => `${g},${n},${pct(n)}`).join('\n') + '\n');
  const colors = { A: '#00ca52', B: '#50a8ff', C: '#ffb200', D: '#a0a0a0' };
  files.set(`${here}grades.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="390" viewBox="0 0 960 390" role="img" aria-labelledby="title desc"><title id="title">Agent skill grade distribution</title><desc id="desc">${Object.entries(grades).map(([g, n]) => `${g}: ${n} skills`).join('; ')}. Snapshot ${esc(data.generated)}; Suede excluded.</desc><rect width="960" height="390" fill="#000"/><g font-family="sans-serif" fill="#ededed"><text x="32" y="42" font-size="26">State of Agent Skills · ${esc(data.generated)}</text>${Object.entries(grades).map(([g, n], i) => `<text x="32" y="${100 + i * 62}" font-size="20">${g}</text><rect x="75" y="${77 + i * 62}" width="${Math.round(n / Math.max(...Object.values(grades)) * 630)}" height="32" fill="${colors[g]}"/><text x="730" y="${100 + i * 62}" font-size="19">${fmt(n)} (${pct(n)}%)</text>`).join('')}<text x="32" y="365" font-size="15">Source: suedeai.directory · ${fmt(thirdParty.length)} third-party skills · structural quality</text></g></svg>`);
  const ranking = rows => table(['Skill', 'Quality score', 'Recorded installs'], rows.map(s => [link(here, s), `${s.score}/100 · ${s.grade}`, installsFor(s) ? fmt(installsFor(s).installs) : 'Not recorded']));
  const shielded = grades.A + grades.B;
  const gap = components[0];
  const openLane = counts('lane').find(([k]) => k === 'free-open-source');
  const stateFaq = faqSection(here, [
    ['What share of agent skills earn an A?', `${fmt(grades.A)} of ${fmt(thirdParty.length)} third-party listed skills (${pct(grades.A)}%) score 90 or more and earn an A in the ${data.generated} snapshot. ${fmt(shielded)} (${pct(shielded)}%) score 80 or more, the level that earns the README quality badges.`],
    ['What does the grade measure?', 'The Suede Skill Check reads the published files: SKILL.md structure and frontmatter, description quality, instruction depth, bundled reference files and scripts, a declared license, recent maintenance and curated-list citations. The score runs from 0 to 99. It describes how complete and well documented a skill is, not how it performs at runtime.'],
    ...(gap ? [['Where do skills lose the most points?', `The ${gap.name.toLowerCase()} component accounts for the most unearned points: ${fmt(gap.missing)} skills sit below its maximum, ${fmt(gap.lost)} points in total. Each listing names its own open points by component, and the free skill check lists the largest ones a publisher controls.`]] : []),
    ['Where do the install counts come from?', `From the Vercel Skills CLI, which publishes install counts for skills added with its CLI. The directory measures no installs of its own. The install snapshot used here was read on ${installsDate || 'the date shown above'}; a skill without a recorded count is shown as not recorded, not as zero.`],
    ...(openLane ? [['How many agent skills are free and open source?', `${fmt(openLane[1])} of ${fmt(thirdParty.length)} third-party listed skills (${pct(openLane[1])}%) use an open-source or open-content license and name no paid service. Every listed skill is free to download from its public repository.`]] : []),
    ['Why are Suede skills left out of the figures?', 'Suede publishes the directory, so its own skills are excluded from every figure and ranking in this report to keep the comparison about third-party publishers.'],
  ]);
  emit({ here, title: 'State of Agent Skills: Quality, Adoption and Licenses', heading: 'State of Agent Skills', extraLd: [stateFaq.ld],
    description: `${fmt(thirdParty.length)} third-party agent skills assessed: ${pct(grades.A)}% earn an A. Explore grades, licenses, missing points and popularity versus quality.`,
    body: `<p class="lead">${fmt(grades.A)} of ${fmt(thirdParty.length)} third-party agent skills earn an A (${pct(grades.A)}%). Every grade comes from the published files and the same 0–99 rubric.</p>
<p>Quality snapshot: <time datetime="${data.generated}">${data.generated}</time>. Install snapshot: ${esc(installsDate || 'unavailable')}. This is the directory’s listed sample, not a census of all agent skills. Suede’s own skills are excluded from every figure and ranking in this report.</p>
<section class="panel"><h2>How the grades fall</h2><img src="grades.svg" alt="${esc(Object.entries(grades).map(([g, n]) => `${g}: ${fmt(n)} skills (${pct(n)}%)`).join('; '))}" width="960" height="390" style="width:100%;height:auto">${table(['Grade', 'Skills', 'Share'], Object.entries(grades).map(([g, n]) => [g, fmt(n), `${pct(n)}%`]))}<p><a href="grades.svg" download>Download chart (SVG)</a> · <a href="grades.csv" download>Download grade data (CSV)</a> · <a href="data.json">Report data (JSON)</a></p></section>
<section class="panel"><h2>Where skills leave points on the table</h2>${table(['Score component', 'Skills below maximum', 'Total unearned points'], components.map(p => [esc(p.name), fmt(p.missing), fmt(p.lost)]))}<p>Unearned rubric points are opportunities to improve the published assessment. They are not evidence that a skill fails at its task. <a href="${rel(here, 'directory/check/')}">Check your own skill</a>.</p></section>
<section class="panel"><h2>Popularity and quality answer different questions</h2><p>The ten most installed skills and the ten highest-scoring skills share ${overlap} ${overlap === 1 ? 'entry' : 'entries'}. Equal quality scores are ordered by listing ID, so this overlap depends on the stated tie-break. Install counts come from the Vercel Skills CLI; missing counts are not zero.</p><h3>Most installed</h3>${ranking(popular)}<h3>Highest scores</h3>${ranking(top)}</section>
<section class="panel"><h2>Licenses and service requirements</h2>${table(['Cost and license lane', 'Skills'], counts('lane').map(([k, n]) => [esc(laneLabel(k)), fmt(n)]))}<p>Cost lanes use recorded license and installation evidence. Compact assessments may not include a full service-dependency review; always check the publisher’s terms.</p></section>
<section class="panel"><h2>The largest categories</h2>${table(['Category', 'Skills'], counts('category').map(([k, n]) => [`<a href="${rel(here, `directory/${k}/`)}">${esc(k.replaceAll('-', ' '))}</a>`, fmt(n)]))}</section>
<section class="panel"><h2>Read the evidence</h2><p><a href="${rel(here, 'directory/methodology/')}">Published grading rubric</a> · <a href="${rel(here, 'directory/api/')}">Open index and per-skill reports</a> · <a href="${rel(here, 'directory/finder/')}">Find skills inside your agent</a></p><p>Scores measure structure, documentation, bundled files, maintenance and curated-list citations. No third-party code was executed; no runtime or security results are inferred.</p></section>
${stateFaq.html}`,
  });

  const finder = 'directory/finder/';
  const finderFaq = faqSection(finder, [
    ['Is the finder free?', 'Yes. The finder is a free skill under the MIT license, and the directory index it searches is a public file with no key, account or rate limit.'],
    ['Does the finder install the skills it finds?', 'No. Discovery is read-only: it returns a shortlist with each skill\u2019s score, license, report and install command for you to inspect. Your agent installs a skill only when you ask it to.'],
    ['Which agents can run the finder?', 'Claude Code, Codex and Cursor, or any agent that reads the Agent Skills format. Install it with the skills CLI and choose your agent when it asks. It needs Node.js 22 or later and HTTPS access to the directory.'],
    ['Where do the results come from?', 'From the directory\u2019s published search index: every listed skill with its Suede Skill Check score, grade, license, cost lane, topics and report link from the dated snapshot. Install counts, when shown, come from the Vercel Skills CLI. Suede\u2019s own skills are excluded from the rankings.'],
    ['What can I ask it?', 'Name the task in plain words, such as React testing or PostgreSQL performance. Add a minimum score, ask for free and open-source skills only, or ask it to compare two or three skills by their score components.'],
  ]);
  emit({ here: finder, title: 'Find Graded Agent Skills from Claude Code or Codex', heading: 'Find graded skills inside your agent', extraLd: [finderFaq.ld],
    description: 'Install the Suede directory finder for Claude Code, Codex or Cursor. Search by task and compare quality scores, licenses, reports and install commands.',
    body: `<p class="lead">Ask “find a graded skill for React testing” and get a shortlist with scores, licenses, source reports and install commands.</p>
<section class="panel"><h2>Install the finder</h2><pre><code id="finder-install">npx skills add https://github.com/JasonColapietro/suede-creator-skills/tree/main/directory/suede-directory</code></pre><button class="button" type="button" data-copy-target="finder-install">Copy install command</button><p>Choose your agent when the skills CLI asks. The finder requires Node.js 22 or later and reads the public index over HTTPS.</p><p><a href="https://github.com/JasonColapietro/suede-creator-skills/tree/main/directory/suede-directory">Inspect the source and SKILL.md</a> · <a href="SKILL.md" download>Download SKILL.md</a> · <a href="search.mjs" download>Download the search script</a></p></section>
<section class="panel"><h2>Try these requests</h2><ul><li>Find a free, graded skill for React testing.</li><li>Compare the best-scoring PostgreSQL skills and show their licenses.</li><li>Find a security-review skill scoring at least 80 and show its report.</li></ul><p>Searches run locally against the downloaded index. The finder returns commands for you to inspect; it does not install or execute a discovered skill. Suede’s own skills are excluded from its rankings.</p></section>
<section class="panel" id="briefing"><h2>Get a weekly briefing on what you care about</h2><p>Tell your agent your interests once, and it summarizes each week’s rising skills, fastest-growing topics, new listings and repository stars for just those areas.</p><p>Try: “Brief me on agent skills for marketing, sales and video, and remember those interests.”</p><p>The finder saves your interests on your own machine and reads the public <a href="${rel(finder, 'directory/weekly.json')}">weekly feed</a>. To get it every week, ask your agent to schedule the briefing, for example with <code>/loop 7d brief me on agent skills</code> in Claude Code or a scheduled task in Codex or Cursor.</p><pre><code>node brief.mjs --interests "marketing, sales, video" --save</code></pre><p><a href="brief.mjs" download>Download the briefing script</a></p></section>
<section class="panel"><h2>Use it without an agent</h2><p>Save the search script, then run:</p><pre><code>node search.mjs "react testing" --min-score 80 --limit 5</code></pre><p>Scores describe structural quality in the dated snapshot. They do not certify runtime performance or security. <a href="${rel(finder, 'directory/api/')}">Read the API documentation</a>.</p></section>
<section class="panel"><h2>What a shortlist includes</h2><ul><li><b>Three to five options</b> that match the task, each with a short reason it fits.</li><li><b>The evidence:</b> publisher, Suede Skill Check score and grade, license, cost lane and the snapshot date.</li><li><b>Links</b> to each listing and its score report, so you can read the components behind the score.</li><li><b>An install command</b> as text, for you to run when you choose a skill.</li></ul><p>Prefer to browse? Start with <a href="${rel(finder, 'directory/for/')}">shortlists by task</a>, <a href="${rel(finder, 'directory/topics/')}">skills by topic</a> or the <a href="${rel(finder, 'directory/top/')}">top 100</a>.</p></section>
${finderFaq.html}`,
  });
  const finderSource = path.join(root, 'directory/suede-directory');
  files.set(`${finder}SKILL.md`, fs.readFileSync(path.join(finderSource, 'SKILL.md'), 'utf8'));
  files.set(`${finder}search.mjs`, fs.readFileSync(path.join(finderSource, 'scripts/search.mjs'), 'utf8'));
  files.set(`${finder}brief.mjs`, fs.readFileSync(path.join(finderSource, 'scripts/brief.mjs'), 'utf8'));

  const history = loadBreakoutHistory(root);
  const risingHere = 'directory/rising/';
  const rising = thirdParty.filter(s => (installsFor(s)?.weekly?.at(-1) || 0) > 0)
    .sort((a, b) => installsFor(b).weekly.at(-1) - installsFor(a).weekly.at(-1) || a.id.localeCompare(b.id)).slice(0, 5);
  const risingRows = rising.map(s => [link(risingHere, s), `${s.score}/100 · ${s.grade}`, fmt(installsFor(s).weekly.at(-1))]);
  const issue = [`# Rising Skills`, ``, `Install snapshot: ${installsDate}. Quality snapshot: ${data.generated}.`, ``,
    `The five listed skills with the most recorded installs in the final week of the recorded CLI install history. These are snapshot figures, not a live leaderboard.`, ``,
    ...rising.map(s => `- ${name(s)} (${s.repo}): ${s.score}/100, ${s.grade}; ${installsFor(s).weekly.at(-1)} installs in the recorded week. ${listingTarget(s).replace("https://skills.suedeai.ai/directory", "https://suedeai.directory")}`),
    ``, `Explore: https://suedeai.directory/top/`, `Read the report: https://suedeai.directory/state-of-agent-skills/`, ``,
  ].join('\n');
  files.set(`${risingHere}issue.md`, issue);
  const risingFaq = faqSection(risingHere, [
    ['What does Rising mean on this page?', 'A rising skill is one of the five third-party listed skills with the most installs in the final week of the recorded CLI install history. It is a weekly adoption figure from a dated snapshot, not a live leaderboard and not growth since your last visit.'],
    ['Where do the weekly install numbers come from?', 'From the Vercel Skills CLI, which publishes install counts for skills added with its CLI. The directory measures no installs of its own; it saves the published weekly history with the date it was read.'],
    ['Does a rising skill score higher on quality?', 'Installs and quality scores answer different questions. Installs show adoption; the Suede Skill Check score shows how complete and well documented the published files are. The table shows both so you can weigh them together.'],
    ['Are Suede\u2019s own skills included?', 'No. Suede publishes the directory, so its own skills are left out of Rising Skills and every other ranking.'],
  ]);
  emit({ here: risingHere, title: 'Rising Skills: Five Agent Skills to Explore Next', heading: 'Rising Skills', extraLd: [risingFaq.ld],
    description: 'Explore five rising agent skills with their quality scores, licenses and sources. Read the latest saved weekly install snapshot from the Vercel Skills CLI.',
    body: `<p class="lead">Five skills to explore next, with quality scores and source reports alongside recorded adoption.</p><p>Install snapshot: ${esc(installsDate || 'unavailable')}. Quality snapshot: ${esc(data.generated)}. “Rising” means installs in the final recorded week of the recorded CLI install history, not growth since your last visit.</p>
<section class="panel"><h2>Top five in the recorded week</h2>${rising.length ? table(['Skill', 'Quality score', 'Weekly installs'], risingRows) : '<p>No weekly install history is available in this snapshot.</p>'}<p><a href="issue.md" download>Download this issue</a> · <a href="${rel(risingHere, 'directory/top/')}#rising">Explore the rising leaderboard</a></p></section>
${history.length ? `<section class="panel" id="trending"><h2>Trending GitHub repos this week</h2><p>New repositories for AI agents created ${esc(history[0].since)} to ${esc(history[0].date)}, ranked by GitHub stars. They are too new to be graded, so read the source before you install.</p>${table(['Repository', 'Stars'], history[0].repos.slice(0, 5).map(r => [`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.repo)}</a>`, fmt(r.stars)]))}<p><a href="${rel(risingHere, ARCHIVE_PATH)}">${esc(ARCHIVE_TITLE)}</a> · <a href="${rel(risingHere, 'directory/guides/best-claude-skills/')}">Best Claude skills by score</a></p></section>
` : ''}<section class="panel"><h2>Before you install a rising skill</h2><ol><li><b>Read what it does.</b> Open the listing and check that its description matches your task.</li><li><b>Check the license.</b> Most listed skills use an open license; some allow non-commercial use only or use the publisher\u2019s own terms.</li><li><b>Read the score report.</b> It shows the points earned for each component, from description quality to recent maintenance.</li><li><b>See what it touches.</b> A full skill page lists the scripts, credentials and outside hosts the skill uses before you install it.</li></ol><p>More ways to find skills: the <a href="${rel(risingHere, 'directory/new/')}">new and updated listings</a>, the <a href="${rel(risingHere, 'directory/state-of-agent-skills/')}">State of Agent Skills report</a> and the <a href="${rel(risingHere, 'directory/finder/')}">finder skill</a> for searching from inside your agent.</p></section>
<section class="panel"><h2>Follow new skills</h2>${newsletter.signup_url ? `<p><a class="button" href="${esc(newsletter.signup_url)}">Get Rising Skills by email</a></p>` : '<p>Email signup is not open yet. Follow new listings and guides through the RSS feed.</p>'}<p><a href="${rel(risingHere, 'directory/feed.xml')}">Subscribe by RSS</a></p></section>
${risingFaq.html}`,
  });

  renderRisingArchive({ history, emit, rel, esc, fmt, table, faqSection });
  renderBadgesHub({ data, emit, rel, esc, fmt, link, thirdParty, faqSection });
  const starsFile = path.join(root, 'directory/growth/github-stars.json');
  const stars = fs.existsSync(starsFile) ? validateStars(JSON.parse(fs.readFileSync(starsFile, 'utf8'))) : null;
  files.set('directory/weekly.json', JSON.stringify(weeklyFeed({ skills: data.skills, topics, installsFor, installsDate, generated: data.generated, stars,
    href: s => listingTarget(s).replace('https://skills.suedeai.ai/directory', 'https://suedeai.directory') }), null, 2) + '\n');
}

// One page to send a publisher: what the quality badges are, who earns them,
// where to copy the snippet, and the repositories with the most eligible skills.
export function badgeHubStats(skills) {
  const eligible = skills.filter(s => Number.isInteger(s.score) && s.score >= 80 && s.score <= 99 && ['A', 'B'].includes(s.grade));
  const byRepo = new Map();
  for (const s of eligible) {
    const r = byRepo.get(s.repo) || { repo: s.repo, count: 0, best: null };
    r.count++;
    if (!r.best || s.score > r.best.score || (s.score === r.best.score && `${s.repo}/${s.name}`.localeCompare(`${r.best.repo}/${r.best.name}`) < 0)) r.best = s;
    byRepo.set(s.repo, r);
  }
  const repos = [...byRepo.values()].sort((a, b) => b.count - a.count || b.best.score - a.best.score || a.repo.localeCompare(b.repo));
  return { eligible: eligible.length, gradeA: eligible.filter(s => s.grade === 'A').length, gradeB: eligible.filter(s => s.grade === 'B').length, repos };
}

function renderBadgesHub({ data, emit, rel, esc, fmt, link, thirdParty, faqSection }) {
  const here = 'directory/badges/';
  const st = badgeHubStats(thirdParty);
  const below = thirdParty.length - st.eligible;
  const rows = st.repos.slice(0, 25).map(r => [`<a href="${rel(here, `directory/${r.repo.split('/').map(seg => seg.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'skill').join('/')}/`)}">${esc(r.repo)}</a>`, fmt(r.count), `${link(here, r.best)} · ${r.best.score}/100 · ${r.best.grade}`]);
  const badgeFaq = faqSection(here, [
    ['Do Suede Skill Check badges cost anything?', 'No. Listings, badges and featured placements are free. Copy the snippet from your listing and paste it into your website or README.'],
    ['Which skills can show a quality badge?', `Listed skills scoring 80 to 99 on the Suede Skill Check get two quality shields: a numeric score shield and an A or B grade shield. In the ${data.generated} snapshot that is ${fmt(st.eligible)} third-party skills. Every listed skill, at any score, has a general listing badge.`],
    ['Does the badge update when my score changes?', 'Yes. The badge image is served from your listing, so it shows the score from the latest directory refresh without changing the embed.'],
    ['What happens if my score drops below 80?', 'Your listing badge keeps working, and existing badge.svg and score.svg links keep resolving. Skills below 80 serve the general listing badge until the score reaches 80 again.'],
    ['How do I raise my score?', 'Open your listing to see the components with points still open, such as a description of 150 to 600 characters, a when-not-to-use line, an example request, reference files, scripts and recent commits. Update the skill, then request a fresh review.'],
  ]);
  emit({ here, title: 'Suede Skill Check Badges for Websites and READMEs', heading: 'Quality badges for your agent skill', extraLd: [badgeFaq.ld],
    keywords: ['agent skill badge', 'Claude Code skill badge', 'Suede Skill Check badge', 'README quality badge'],
    description: `${fmt(st.eligible)} listed agent skills qualify for a Suede Skill Check badge. Show your score on your website or in your README and link readers to the full report.`,
    body: `<p class="lead">Show readers your skill’s Suede Skill Check score on your website or in your README. Each badge links to your listing, with the score breakdown, license, source and install command.</p>
<section class="panel"><h2>Two shields for skills scoring 80–99</h2><p class="shield-pair"><img src="${rel(here, 'directory/badges/grade-a.svg')}" alt="Suede Skill Check: Grade A" width="160" height="175" loading="lazy"> <img src="${rel(here, 'directory/badges/grade-b.svg')}" alt="Suede Skill Check: Grade B" width="160" height="175" loading="lazy"></p>
<p>Grade A (90–99) shows a gold shield; grade B (80–89) shows the standard shield. Each skill also gets a numeric score shield. In the ${esc(data.generated)} snapshot, ${fmt(st.eligible)} third-party skills qualify: ${fmt(st.gradeA)} at grade A and ${fmt(st.gradeB)} at grade B, across ${fmt(st.repos.length)} repositories.</p></section>
<section class="panel" id="get"><h2>Add your badge in three steps</h2><ol>
<li><b>Find your skill.</b> Search the <a href="${rel(here, 'directory/')}">directory</a> or run the <a href="${rel(here, 'directory/check/')}">free skill check</a> with your repository URL.</li>
<li><b>Copy the snippet.</b> Every eligible listing has a Badge section with Markdown and HTML for the score shield, the grade shield, or both.</li>
<li><b>Embed it on your website or in your README.</b> The image updates when the directory refreshes, so the badge always shows your current score.</li></ol>
<p>Display a linked badge, then <a href="${rel(here, 'directory/submit/')}">request badge verification</a>: eligible verified skills can receive a featured placement while the offer is open.</p></section>
<section class="panel"><h2>Repositories with the most badge-ready skills</h2><div class="table-wrap"><table class="checks"><thead><tr><th scope="col">Repository</th><th scope="col">Skills scoring 80+</th><th scope="col">Top skill</th></tr></thead><tbody>${rows.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p>Suede’s own skills are excluded from this list.</p></section>
<section class="panel" id="improve"><h2>Raise your score to 80</h2><p>${fmt(below)} listed skills score below 80. Your listing names the components with the most points still open, such as description length, examples, references and recent maintenance. Update your skill, then <a href="${rel(here, 'directory/submit/')}#improve">request a fresh review</a>.</p><p><a href="${rel(here, 'directory/methodology/')}">Read the scoring rubric</a></p></section>
${badgeFaq.html}`,
  });
}
