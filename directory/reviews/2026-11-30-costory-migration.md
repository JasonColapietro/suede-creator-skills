# Costory repository migration and standalone-skill intake — November 30, 2026

**Status: staged source review; rebuild and validation pending. Do not merge or deploy.**

Canonical repository: [costory-io/finops-skills](https://github.com/costory-io/finops-skills/tree/2189aabf157479232fa27b93c41b4a574fadb19c), revision `2189aabf157479232fa27b93c41b4a574fadb19c` (2026-11-30 16:12:40 UTC). The GitHub API resolves both the former and current repository names to repository ID 1186372172. The original public application [#243](https://github.com/JasonColapietro/suede-creator-skills/issues/243), publication timestamp and [October 19 review](2026-10-19-costory.md) are unchanged. The latter records historical source revision `38438bd87c39b1df3f07ca80e6577579c4c039ba` and ratings 85, 81, 80 and 81; those ratings are not current assessments.

## Scope and source review

Retain the four previously accepted paths and add exactly these five standalone paths under `plugins/finops-skills/skills/`. No whole-repository installation command, other MCP plugin additions or unreviewed skills are approved. Two existing SKILL.md blobs changed (BigQuery corrects physical storage/time-travel arithmetic; costory-finops updates version and workspace pricing language). The other two instruction blobs match the earlier revision. Reparse all nine at the pinned revision.

The new skill instructions declare matching names, English descriptions with clear use triggers, bodies below 500 lines and the nearest `plugins/finops-skills/LICENSE` is MIT. Existing MCP paths remain Apache-2.0. The source tree has shell/Python and SQL helpers; this is not the original instruction-only review.

### Preliminary graded-v2 structural calculation

Eight structural checks appear satisfied on source inspection. Values below were calculated from the existing grade.py formula, with zero current citation credit, not published ratings; authoritative parser/curator output and policy/deduplication checks are still required. The existing method must remain unchanged.

| Skill | SKILL.md blob | Description chars | Body lines | Body words | Files | Kinds | Provisional score |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| cost-allocation-audit | e31b1dc9f3711e6c1d3e00d3f698c3631d80a037 | 785 | 158 | 2796 | 11 | rs | 83 |
| cloud-bill-jump | 57d42ce998c6f1dd0e85d69bfaaabfb144101097 | 696 | 172 | 3120 | 15 | rs | 80 |
| bigquery-cost-audit | cfe84afbf9cd08a8bc0c6068a88e8624f4ec33f4 | 570 | 125 | 2003 | 6 | s | 82 |
| llm-cost-allocation | db3ec32a2c14eb6353d4b9edc61b307da6f37ba5 | 703 | 156 | 2468 | 3 | rs | 83 |
| ai-coding-spend-per-developer | 1e066e068120f76a39012fb42c033875954858a2 | 661 | 132 | 2830 | 3 | rs | 83 |

### Setup and safety boundaries

- [cost-allocation-audit](https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/cost-allocation-audit/SKILL.md): Audit tagging and cost ownership from AWS CUR, GCP billing exports or FOCUS data; draft allocation rules without applying them. Use billing-export CSVs or authorized Athena/BigQuery read access. SQL queries may incur cloud charges. Review proposed allocation rules; do not change tags or billing configuration.
- [cloud-bill-jump](https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/cloud-bill-jump/SKILL.md): Decompose AWS and GCP billing changes into calendar, one-off, commitment, price, usage and mix effects, then trace the first material change. Requires billing exports or authorized Athena/BigQuery read access. Use dry-run SQL where available; queries may incur charges. Never change resources, commitments or budgets.
- [bigquery-cost-audit](https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/bigquery-cost-audit/SKILL.md): Investigate repeated queries, storage models, reservations and backup tables using BigQuery metadata; rank proposed savings without making billing changes. Requires authorized BigQuery INFORMATION_SCHEMA access and a query billing project. Query jobs can incur charges; redact historical SQL containing sensitive data. Review any ALTER statements separately.
- [llm-cost-allocation](https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/llm-cost-allocation/SKILL.md): Allocate Anthropic and OpenAI API costs by key, team or feature using usage and billing reports, pinned price data and explicit reconciliation. Use authorized reporting access only; provider Admin keys may grant broad privileges. Store keys in environment variables or a secrets manager, pin price-book inputs, reconcile to invoices and never share credentials.
- [ai-coding-spend-per-developer](https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/ai-coding-spend-per-developer/SKILL.md): Compare AI coding-tool seat and usage costs across teams using authorized provider reporting, with explicit estimates and adoption-focused aggregate reporting. Requires authorized provider reports or admin credentials plus a user-maintained team mapping. Keep per-person exports private; aggregate small teams and do not use spend as a productivity ranking.

Inspected the five instruction files and the primary Python/shell entry points; no third-party code or cloud queries were executed. Athena and BigQuery wrappers submit query jobs; read-only data access does not imply zero cost or no writes to query-result storage. LLM allocation can read a remote price book and uses broad Admin API keys; restrict price-book sources and credential scope. Coding spend collects individual identity and activity data; restrict access and report aggregates. Provider pricing and API behavior were not independently runtime-verified. Maintain `security_scan_status: not_scanned` and do not claim certification.

## Historical evidence and link continuity

The existing Featured anchor `/featured/#costory`, badge artwork and original publication date remain unchanged. Re-key labels, setup notes, original listing dates, install snapshots and star history for the same repository identity. Preserve application #243's original repository text, four-skill scope and hash; resolve its alias only when checking the current placement and listing. A host-scoped permanent wildcard redirect preserves legacy collection, skill, report and badge paths. Verify both the standalone host and existing /directory/ host migration, including fragments, query strings and asset URLs.

The prior citation receipt is retained here verbatim:
```json
[
  {
    "source": "TensorBlock/awesome-mcp-servers",
    "commit": "9d8b67f2f48143e3576452a30fbe0a6b1a51e1a6",
    "path": "docs/cloud-platforms--services.md",
    "target": "https://github.com/costory-io/costory-finops-mcp-skills",
    "verified_at": "2026-10-22"
  }
]
```
The TensorBlock document still directly links to the old name, not the new canonical URL. The current verifier requires an exact target; do not silently rewrite this receipt or award a fresh citation point. Preserve it as historical evidence until a new direct citation is verified (or the citation policy explicitly supports redirect-equivalent repository identity).

## Required release checks

- Run the standard parser and curator against the pinned source, check all nine exact scopes, license and install facts, policy checks, duplicates and source-derived ratings. Preserve historical data and review unrelated changes before publication.
- Rebuild the catalog, directory pages, reports, badges, search, sitemap and Awesome Markdown using the standard builders. Do not hand-edit generated pages.
- Confirm no duplicate legacy repository record, old listed-since dates, canonical routes, permanent redirect coverage, Featured badge, application scope, nine full pages and no repository-wide install command.
- Run npm run build:directory, npm run validate, npm run test:directory, npm run test:python and relevant application/SEO/browser tests; check git diff --check.
- DNS/network access from the editing runtime prevented a checkout and regeneration. Generated files and the scored snapshot have not been updated by this source-only draft. Do not merge until generation and CI pass, and the owner approves merge/deployment.
