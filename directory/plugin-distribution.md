# Suede Skills plugin distribution

## OpenAI directory upload

Build from a clean checkout with `npm ci --ignore-scripts` and `node scripts/build-openai-plugin.mjs`. Upload the resulting ZIP to the [Plugins dashboard](https://platform.openai.com/plugins) under the verified publisher. Review metadata and all skill scans, then submit for review. Record the dashboard status before claiming submission or publication.

The GitHub installation includes a local MCP server. The directory ZIP contains skills only. OpenAI [requires a separate submission](https://developers.openai.com/plugins/deploy/submission) for adding MCP to a skills-only listing. Request [local MCP access](https://developers.openai.com/plugins/deploy/desktop-only) through the organization's OpenAI representative before submitting that package.

## Refresh 2026-12-19: what changed and the ranked queue

Checked 2026-12-19 from the cloud session: GitHub search of every PR and issue the owner's account opened on other repositories, the raw README of 21 awesome lists (GetBindu's did not load), the Claude and OpenAI plugin-directory docs, and five new roundup pages. Nothing was submitted, posted or emailed.

**Status changes since 2026-11-02**

- hashgraph-online/awesome-codex-plugins: **listed**. PR #645 merged 2026-11-04. The entry is titled with the old company name; a one-word rename PR is queued below.
- heilcheng/awesome-agent-skills: **listed** (PR #659 closed because the entry already existed). The line says "66 skills"; a count-free replacement is queued below.
- The current public list is maintained separately in `docs/listings.json`.
- Still open, no action from here: hesreallyhim/awesome-claude-code issue #3448, 0xNyk/awesome-hermes-agent issue #571, RankSpotAI #18, ZeroPointRepo #163, gmh5225 #137 (all since 2026-11-03), travisvn #1205, davila7 #857, ccplugins #430 (since 2026-09-02), composio-community #396, erkcet #14 (since 2026-08-05), GetBindu #194.
- Closed without merge: BehiSecc #677 and karanb192 #263 (both lists still carry an entry), jqueryscript #568, yiancode #202, ikaijua #770 and #952, m-fyi #1, ranbot-ai #7, aiworkflow-labs #1.
- punkpeye/awesome-mcp-servers: **never submitted**. Its README has no entry for this pack.
- Anthropic's directory (claude.com/plugins, 2,171 plugins on 2026-12-19): **not listed**. The September form submission predates the developer portal; the Claude Code docs now say earlier form submissions must be moved to the portal.
- OpenAI's plugin directory for ChatGPT and Codex: **now takes submissions**, including a skills-only path. The earlier "not open yet" row is out of date.

**Repo changes in this refresh**

- `.claude-plugin/icon.png` (the 512 px Suede mark) and `icon` in `.claude-plugin/plugin.json`. `claude plugin validate` flagged ICON_MISSING, and the Claude directory portal locks the listing icon the first time the plugin is saved, so it has to be in place before the portal step. The remaining validator warning is the repository's own `CLAUDE.md` at the plugin root, which is not shipped as plugin context and does not block submission.
- `node scripts/build-openai-plugin.mjs` writes `dist/openai-plugin/suede-skills-openai-<version>.zip` (gitignored), the skills-only upload for the OpenAI portal: the Codex manifest without `mcpServers` or MCP capability claims, with a `supportURL`, every skill, the logo, composer icon, screenshots and licence files. `--check` verifies it without writing; `tests/test_openai_plugin.mjs` runs in `npm test`.

**Ranked queue** (reach first, then minutes of owner time)

| # | Target | Reach | Route | What to do |
| --- | --- | --- | --- | --- |
| 1 | Anthropic directory | Every claude.ai, Cowork and Claude Code user; one listing syncs to all three | [claude.ai/directory/manage](https://claude.ai/directory/manage), paid plan | Follow "Move an earlier submission to the developer portal", point it at `JasonColapietro/suede-creator-skills`, plugin `suede-skills`. Run the [pre-submission checklist](https://claude.com/docs/plugins/pre-submission-checklist). |
| 2 | OpenAI plugin directory (ChatGPT and Codex) | Every Codex and ChatGPT plugin user | [platform.openai.com/plugins](https://platform.openai.com/plugins) > Create plugin > Skills only | Needs an OpenAI organization with identity verification. Run `node scripts/build-openai-plugin.mjs`, upload the zip, clear the scan findings, submit. Review the generated ZIP's listing copy before upload. |
| 3 | punkpeye/awesome-mcp-servers | 94k stars | [Edit README](https://github.com/punkpeye/awesome-mcp-servers/edit/main/README.md), Developer Tools, alphabetical | `- [JasonColapietro/suede-creator-skills](https://github.com/JasonColapietro/suede-creator-skills) [![JasonColapietro/suede-creator-skills MCP server](https://glama.ai/mcp/servers/JasonColapietro/suede-creator-skills/badges/score.svg)](https://glama.ai/mcp/servers/JasonColapietro/suede-creator-skills) 📇 🏠 🍎 🪟 🐧 - Local MCP server (`npx suede-skills-mcp`) that serves every Suede skill: discovery, install options, code grading, SEO copy audits and QA checklists.` |
| 4 | Smithery | One-click MCP installs | [smithery.ai/servers/new](https://smithery.ai/servers/new), GitHub login | Repo, package `suede-skills-mcp`, stdio, `npx suede-skills-mcp` |
| 5 | LobeHub skills marketplace | Large LobeChat audience | "Request a Skill" on [lobehub.com/skills](https://lobehub.com/skills) | Repo URL |
| 6 | mcp.so, Cursor Directory, agenticskills.io, codex-marketplace.com | Medium | Forms (rows in "Directory forms" below); agenticskills.io is [agenticskills.io/submit](https://agenticskills.io/submit) | Repo URL and the one-line description |
| 7 | aiagents.org.uk skills directory | 38 hand-checked skills; listings cannot be bought | Email from its [skills page](https://aiagents.org.uk/skills/): GitHub link plus one line | Pitch one skill, not the pack: `suede-seo-audit`, "SEO, AEO and AI-search audit with A-F lanes and exact fixes." |
| 8 | Tencent SkillHub (skillhub.cn), ClawHub | Chinese-market and OpenClaw users | SkillHub route unconfirmed; ClawHub is `clawhub skill publish` from its CLI | Owner CLI login |
| 9 | hashgraph-online/awesome-codex-plugins rename | Existing entry | Edit README | Replace the entry title with `Suede Skills` (company-name rule) |
| 10 | heilcheng/awesome-agent-skills refresh | Existing entry | Edit README | `- [JasonColapietro/suede-creator-skills](https://github.com/JasonColapietro/suede-creator-skills) - SEO and GEO audits, code review with A-F grades, CI gates and app shipping` |
| 11 | MCP Market claim | Existing entry still says 23 skills | "Claim this listing" | Unchanged from the 2026-11-02 row |

Open PRs and issues above are waiting on maintainers; a polite bump on items older than 60 days (travisvn #1205, davila7 #857, ccplugins #430, composio-community #396, erkcet #14) is the only follow-up worth making.
