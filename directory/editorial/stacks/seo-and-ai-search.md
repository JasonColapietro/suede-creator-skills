# Which agent skills help you rank in Google and get cited by AI?

By [Jason Colapietro](https://suedeai.ai/founder), Founder and CEO of Suede. Author of *Stake Your Claim*, *Proof as Infrastructure* and *The Human Authenticity Layer*, holder of the VoicePrint patent, and a builder of companies for two decades.

Reviewed December 30, 2026.

**Start with a baseline.** Use [seo](https://skills.suedeai.ai/directory/mblode/agent-skills/seo/) to record what a crawler can read and which pages appear in search. If you use Next.js, check the server-rendered page with [nextjs-developer](https://skills.suedeai.ai/directory/jeffallan/claude-skills/nextjs-developer/). Add the two tool skills below only when you want agents to take actions on the site.

## The stack

Each link opens the source and scoring details for that skill. Start with the part of the site you can change and measure.

| Skill | Repository | Score | What it does |
| --- | --- | --- | --- |
| [seo](https://skills.suedeai.ai/directory/mblode/agent-skills/seo/) | [mblode/agent-skills](https://github.com/mblode/agent-skills) | {{score:mblode/agent-skills/seo}} · {{grade:mblode/agent-skills/seo}} | Audits and fixes technical SEO, researches search demand, creates content briefs, and measures SEO, AEO and GEO performance. |
| [tool-design](https://skills.suedeai.ai/directory/muratcankoylan/agent-skills-for-context-engineering/tool-design/) | [muratcankoylan/Agent-Skills-for-Context-Engineering](https://github.com/muratcankoylan/Agent-Skills-for-Context-Engineering) | {{score:muratcankoylan/agent-skills-for-context-engineering/tool-design}} · {{grade:muratcankoylan/agent-skills-for-context-engineering/tool-design}} | Guides the tool-interface layer of agent systems, including tool descriptions, schemas, response formats, error recovery messages and MCP server design. |
| [nextjs-developer](https://skills.suedeai.ai/directory/jeffallan/claude-skills/nextjs-developer/) | [jeffallan/claude-skills](https://github.com/jeffallan/claude-skills) | {{score:jeffallan/claude-skills/nextjs-developer}} · {{grade:jeffallan/claude-skills/nextjs-developer}} | Guides building Next.js 14+ applications with App Router, server components and server actions, including route handlers, middleware, streaming SSR, metadata and Vercel deployment. |
| [add-webmcp](https://skills.suedeai.ai/directory/browserbase/skills/add-webmcp/) | [browserbase/skills](https://github.com/browserbase/skills) | {{score:browserbase/skills/add-webmcp}} · {{grade:browserbase/skills/add-webmcp}} | Analyzes an existing web application for safe user-visible capabilities, implements first-party WebMCP tools, and validates discovery and invocation with Stagehand. |

## How to use it
1. Choose a real question from a sales call. Run **seo** on the page that should answer it. Save the date, search engine, question, cited URLs and the exact passage that supports each answer. If the engine gives no citations, record that too.
1. Run **seo** first and record a baseline: a technical audit, the search demand for the queries you care about, and your SEO, AEO and GEO performance. AEO and GEO are the numbers most SEO tooling still does not report, so write them down before you change anything.
2. Fix the technical base with **nextjs-developer** if you are on Next.js 14 or later. It covers App Router, server components, route handlers, middleware, streaming SSR and metadata. A page that renders its content on the server, with correct metadata, is a page a crawler can read in full.
3. Write for the answer, not the keyword. No skill in this stack does this for you. Put the direct answer in the first paragraph, use question headings, state specific facts with sources, and use one consistent name for your company and product everywhere it appears. That is my reading of what gets lifted into an AI answer, and it is also plain good writing.
4. Use **add-webmcp** to analyze the application for safe, user-visible capabilities, implement first-party WebMCP tools, and validate discovery and invocation with Stagehand. Ranking gets you read by a crawler; this gets you used by an agent.
6. Repeat the same question after the change, keeping the engine and location fixed. Compare cited pages across several runs, then check relevant clicks and inquiries separately. A single answer can vary between runs.
6. Re-run seo on a schedule and compare the AEO and GEO figures against the baseline from step 1. A change without a baseline is an anecdote.

## Install the stack

```bash
npx skills add https://github.com/mblode/agent-skills/tree/main/skills/seo
npx skills add https://github.com/muratcankoylan/Agent-Skills-for-Context-Engineering/tree/main/skills/tool-design
npx skills add https://github.com/jeffallan/claude-skills/tree/main/plugin/skills/nextjs-developer
npx skills add https://github.com/browserbase/skills/tree/main/skills/add-webmcp
```

The [skills CLI](https://github.com/vercel-labs/skills) works for Claude Code, Codex, Cursor and other agents, and each skill's page in the directory lists the copy-by-hand routes if you would rather not run npx.

## What to check before you install

- Licenses: all four are MIT. Confirm the license file in each repository anyway; a directory field is a record, not a legal review.
- Services: seo names no outside service in its summary, so check its SKILL.md for any data source it expects. add-webmcp validates with Stagehand, so expect to set that up. nextjs-developer mentions Vercel deployment, which only matters if that is where you host.
- Read each SKILL.md before you enable it, and read what it sends to outside services with your credentials. The directory has not security scanned any skill.

## FAQ

### Why is this stack so small?

Because four skills cover the measurable parts of the job and the rest is writing. The directory lists more SEO skills in its Marketing and SEO category, including audit, schema and content-brief skills, and I would add them once the baseline and the technical base are in place. Stacking ten SEO skills before you have a measurement is how a team ends up busy and unranked.

### Do these skills work in Codex and Cursor?

Yes. All four use the [Agent Skills](https://agentskills.io/) format, so the same folder works in Claude Code, Codex, Cursor and any other agent that reads a SKILL.md. The skills CLI installs for each of them, and every skill page in the directory shows the commands.

### How do these skills earn citations in AI answers?

seo measures AEO and GEO performance, so you can measure whether you are being cited. Citations follow the page: a clean answer, specific facts, a consistent name, and a site that renders completely. Measure, fix, write, measure again.
