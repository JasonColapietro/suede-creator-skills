# Frontmost AI AEO skills: accepted scope and source review

Request: by email from Frontmost AI, November 26, 2026 (no application issue). Assessed November 30, 2026 at [70070432534c253e334d5bb84e39cf0c9138c1ee](https://github.com/frontmost-ai/aeo-skills/tree/70070432534c253e334d5bb84e39cf0c9138c1ee). Scope: the 20 MIT-licensed skills under `skills/` in the `frontmost-aeo` Claude Code plugin.

## Assessment

All 20 skills pass required frontmatter and the listing gate when parsed with `scripts/directory/parse_skills.py` and checked with `grade.run_checks`. Nineteen pass all seven graded checks. `answer-pages` misses the trigger check: its description says "Use before you write content for AI search", which the current trigger detector does not recognize. The repository `LICENSE` is MIT and the last commit is November 16, 2026. No skill trips a listing-policy rule in `curate.py`, the content filter or the language filter. The rubric is unchanged; the skills are scored by the existing graded-v2 pipeline at the next catalog refresh, with no manual points.

## Accepted scope

`directory/inclusions.json` records the repository, the 20-skill allowlist and the `skills` source root. The repository's `examples/` folder holds worked examples, not skills, and future additions are outside this approval. All 20 are filed under Marketing and SEO in `labels.json`, because the automatic classifier spreads them across developer tools, AI agents, documents and testing.

## Data flow and requirements

Each skill is instructions and reference Markdown with no bundled scripts. The plugin's `.mcp.json` adds one HTTP MCP connector at `app.frontmost.ai`, which reads nothing until the user signs in. Thirteen skills work without an account from a website address, web search or what the user supplies, and can optionally read recorded AI answers from a Frontmost AI project. Seven need a Frontmost AI project: `answer-accuracy`, `answer-pages`, `autopilot`, `placement-tracker`, `question-gaps`, `rival-gaps` and `scan-review`. Frontmost AI plans are paid after a trial; pricing was not verified here.

The skills draft by default. Sending mail, posting, adding tracked questions or using credits wait for the user's approval, and the skills state that they never pay, accept terms or create accounts. `autopilot` schedules itself after set-up; its opt-in Full-send mode merges its own pull requests when every changed file is a page in the charter's folder, `robots.txt`, `llms.txt` or the sitemap. `community-replies` drafts Reddit and forum replies that the person posts; it does not post. These requirements are published as the listing notes in `notes.json`.

This was structural assessment and targeted read-only source inspection. No submitted code, plugin install, connector sign-in or account use was run. No full malware/security scan or runtime validation was performed. **security_scan_status: not_scanned.**

## Editorial disposition

Accepted for the next scored-catalog refresh as a directory listing only. No guide placement, Featured placement, grade claim or security certification is part of this decision. The owner's reply to the request gives the maintainer the listing badge link and a link to star this repository.
