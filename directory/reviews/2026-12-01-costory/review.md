# Costory repository rename and five standalone FinOps skills

Recommend adding five MIT-licensed skills to the existing Costory collection. Each works with the user's own billing data, without a Costory account. The four Apache-2.0 workflows retain their editorial placement under [Featured · Costory](https://suedeai.directory/featured/#costory) and their [original review](../2026-10-19-costory.md).

The assessment used the directory parser, curator and graded-v2 scorer on December 1, 2026. GitHub resolves the former repository name to the same project, repository ID 1186372172. [Reviewed revision](https://github.com/costory-io/finops-skills/tree/2189aabf157479232fa27b93c41b4a574fadb19c) · [Standalone license](https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/LICENSE)

## Standalone assessments

| Skill | Score | What a user gets | Setup or limit |
| --- | ---: | --- | --- |
| [Cost allocation audit][allocation] | 84 · B | Tag coverage weighted by spend, draft ownership rules and the unallocated remainder. | Supply a cloud billing export. The SQL helper renders queries for Athena or BigQuery. Python can process a FOCUS CSV locally, including Azure exports. |
| [Cloud bill jump][jump] | 81 · B | A period-over-period explanation that accounts for calendar effects and commitments before breaking down price, usage and mix. | Read AWS CUR, GCP billing or FOCUS data. Warehouse queries can incur charges. A dated change record helps confirm the cause. |
| [BigQuery cost audit][bq] | 83 · B | Four metadata checks rank repeated queries, storage choices, slot economics and backup tables by estimated monthly impact. | The BigQuery CLI or console needs regional metadata access and permission to run jobs. Confirm region and contract prices before acting. |
| [LLM cost allocation][llm] | 84 · B | Spend by team, key or project, reconciled to the provider total with any residual shown. | Python 3, an Anthropic or OpenAI admin key and pricing data. A price file can be local or fetched from a pinned URL. |
| [AI coding spend per developer][coding] | 84 · B | Team adoption, idle seats and cost per active developer across coding tools. | The collector reads Claude Code, Cursor and Copilot admin data. Seat prices, team mappings and manual exports cover gaps such as Codex seats. Detailed local CSVs contain person-level rows. |

[allocation]: https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/cost-allocation-audit/SKILL.md
[jump]: https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/cloud-bill-jump/SKILL.md
[bq]: https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/bigquery-cost-audit/SKILL.md
[llm]: https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/llm-cost-allocation/SKILL.md
[coding]: https://github.com/costory-io/finops-skills/blob/2189aabf157479232fa27b93c41b4a574fadb19c/plugins/finops-skills/skills/ai-coding-spend-per-developer/SKILL.md

## How the scores were calculated

All five pass required frontmatter and seven graded structural checks. Each earns 56 structural points, 3 for a quoted phrase, 2 for bundled scripts, 9 for maintenance and 1 for the verified repository citation. The grader awarded zero points for description boundaries, declared tool permissions and compatibility. The five descriptions do say when to use each skill.

| Skill | Description length (5) | Instruction depth (7) | Reference folder (3) |
| --- | ---: | ---: | ---: |
| Cost allocation audit | 3 | 7 | 3 |
| Cloud bill jump | 3 | 4 | 3 |
| BigQuery cost audit | 5 | 7 | 0 |
| LLM cost allocation | 3 | 7 | 3 |
| AI coding spend per developer | 3 | 7 | 3 |

Cloud bill jump has 3,120 body words, above the full-credit range of 500–3,000. BigQuery cost audit ships four SQL files but lacks a references directory at this revision. TensorBlock links to the former GitHub name. Its link and GitHub's rename were verified together. The eight tracked discovery READMEs contain neither name. [Citation document](https://github.com/TensorBlock/awesome-mcp-servers/blob/2abde3a2e2526296ad973e59ff17bcf376841fbc/docs/cloud-platforms--services.md) · [Scoped ingestion receipt](scoped-ingestion.json)

## Existing listing and links

The canonical collection is `costory-io/finops-skills`. Its nine records use exact reviewed paths. Six other MCP skills remain outside the requested scope. The original four grades reproduce at the new pin (BigQuery 85, cost-change-investigation 81, virtual-dimensions 81 and costory-finops 80). The Featured card retains its ID, publication date, October source pin, four workflow descriptions and review. Its original badge and anchor are stable. Permanent redirects cover the former collection and every old skill, score badge, letter badge and JSON report under both directory URL forms. The four MCP workflows keep their original listing dates and maker claim IDs.

This is a static assessment. No Costory skill, provider query or connector was run, and the directory scan status is `not_scanned`. Scores measure the evidence in the reviewed files.
