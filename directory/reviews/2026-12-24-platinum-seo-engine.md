# Platinum SEO Engine: accepted scope and editorial review

Request: invited and accepted by email on November 25, 2026 (no application issue). Reviewed December 24, 2026 at [eee6301](https://github.com/popiliadam/platinum-seo-engine/tree/eee630198a0c92a85a26a49f6775a8fe7e2e7b37).

**Accepted for the directory and for Featured.** Eleven skills are listed, all under Marketing and SEO.

## Accepted scope

The plugin holds 50 skills. In an isolated eligibility run the unchanged directory parser and curator admitted 45. Four did not pass the frontmatter checks (`generate-images`, `monitoring-weekly`, `new-blog` and `sf-crawl-orchestrator`), and `scrapling-ops` was held by the published listing policy because its description names anti-bot and Cloudflare bypass.

The skill descriptions are written mainly in Turkish with English trigger phrases. The automated language filter counts Latin letters and lets them through, while the published rule asks for descriptions mainly in English so the pages read consistently. The accepted scope is therefore the eleven SEO workflows that the publisher marks active and that pass all seven graded checks, each with an English summary in `labels.json`. The remaining active skills can join when they carry an English description. Skills the publisher marks `wip` are outside this scope.

## Data flow and requirements

The plugin needs Python 3.11 or later, Node.js 18 or later, a Google service account for Search Console and a local workspace folder. `geo-analysis` calls DataForSEO, which is paid, and `quick-wins` calls it for its AI Overview check unless that check is turned off. Both have a budget check before the call. State is kept in local files: a workbook and an append-only event log. The plugin registers hooks at session start, on prompts, around tool use and at stop. They run local Python scripts that validate writes, scan for secrets and ask for consent before outward actions. Its MCP configuration also starts a scraping server and points one server at a path on the publisher's own computer, which will not resolve elsewhere.

Pinned source reviewed:

- [README](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/README.md)
- [Plugin manifest](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/.claude-plugin/plugin.json)
- [MCP configuration](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/.mcp.json)
- [Tool hooks](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/hooks/pre-tool-use.json)
- [brand-onboarding](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/meta/brand-onboarding/SKILL.md)
- [cannibalization](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/discovery/cannibalization/SKILL.md)
- [content-decay](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/discovery/content-decay/SKILL.md)
- [geo-analysis](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/discovery/geo-analysis/SKILL.md)
- [gsc-pull](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/ingestion/gsc-pull/SKILL.md)
- [init-project](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/meta/init-project/SKILL.md)
- [portfolio-weekly-brief](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/reporting/portfolio-weekly-brief/SKILL.md)
- [quick-wins](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/discovery/quick-wins/SKILL.md)
- [sf-import](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/ingestion/sf-import/SKILL.md)
- [weekly-summary](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/reporting/weekly-summary/SKILL.md)
- [whats-next](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/skills/meta/whats-next/SKILL.md)
- [License](https://github.com/popiliadam/platinum-seo-engine/blob/eee630198a0c92a85a26a49f6775a8fe7e2e7b37/LICENSE): AGPL-3.0.

Source inspection only. No publisher code was executed, no account was connected and no runtime or security certification is implied. The featured placement does not change a score. **security_scan_status: not_scanned.**
