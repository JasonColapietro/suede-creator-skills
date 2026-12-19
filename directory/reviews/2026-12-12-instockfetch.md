# InStockFetch editorial review

Reviewed December 12, 2026 for the [Suede Directory roundup](https://skills.suedeai.ai/blog/seven-agent-workflows.html#instockfetch).

[Publisher submission](https://github.com/JasonColapietro/suede-creator-skills/issues/537) · [Source snapshot](https://github.com/ecom-crawl/instockfetch-agent-skills/tree/1e5b7426a421034f7d0a43dc5a49b93cd1cc3ee4) · [Reviewed file](https://github.com/ecom-crawl/instockfetch-agent-skills/blob/1e5b7426a421034f7d0a43dc5a49b93cd1cc3ee4/skills/target-data/SKILL.md)

## Selected workflow

The target-data skill connects a specific Target product to nearby stores, prices and a timestamped stock check. Find the product ID, check a ZIP code and report capped quantities as “10 or more.”

The submitted target-data skill prefers MCP and documents a Python REST fallback. Its rules preserve fetchedAt, the quantityCapped flag and a budget for searches across multiple ZIP codes.

## Access and licensing

An InStockFetch key is required. Each successful request costs a unit. Confirm stock before travelling. InStockFetch is independent of Target.

MIT · skill. This editorial selection covers the workflow described above. Review used the repository documentation and source at the linked revision. It involved no installation, live account, transaction or performance test. The placement carries no catalog grade or upstream badge verification.
