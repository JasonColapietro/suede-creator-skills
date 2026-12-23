# Suede Skills

Suede Skills is an open-source pack of agent skills by Jason Colapietro and Suede. It gives founders, marketers, and small teams reusable workflows for SEO audits, AI search visibility, conversion copy, campaign planning, and business operations. It also covers code review, iOS and Android app delivery, and music release prep.

Describe the job in plain words and the matching skill loads. Every skill is a readable `SKILL.md` you can open and adapt to your business.

## Try it

- "Audit this page for search visibility and give me prioritized fixes: [your page URL]"
- "Rewrite this landing page so more visitors sign up."
- "Review this pull request and grade it from A to F."
- "Where is our team losing time? Map the bottlenecks and what to fix first."

## What is inside

| Area | What you can do |
| --- | --- |
| Search and AI visibility | Audit pages and sites, plan AI search content, cluster keywords, find ranking gaps |
| Copy and creative | Rewrite pages, review interface design, write ad variants, plan video and image work |
| Marketing channels | Plan ads, email, SMS, referrals, partnerships, and outreach |
| Revenue and operations | Improve pricing, onboarding, analytics, and lead routing, and map operational bottlenecks |
| Code and apps | Review and grade changes, set up CI gates, write AI evals, prepare app releases |
| Strategy and rights | Research competitors and customers, plan launches, organize rights for creative work |

Browse the full catalog at [skills.suedeai.ai](https://skills.suedeai.ai/skills/).

## What the plugin runs

**Skills.** Markdown instructions, with reference files and helper scripts in the same folder. Your agent runs a helper script when a task calls for it, under your permission settings. The scripts read the files and folders you point them at and write reports to the paths you choose.

**Subagent profiles.** Six profiles used by `suede-graph-flo-xr` to compare plans, build the selected change in an isolated Git worktree, and verify it. The bundled runner is for Claude Code on macOS.

**One local MCP server.** `mcp/suede-skills-mcp.mjs` starts with Node.js 22 or later, has no package dependencies, and offers read-only tools for finding skills, reading their instructions, planning a workflow, and producing audit checklists.

**Network use.** Five parts of the plugin make web requests, each only when you ask for that task:

- `suede_live_page_audit`, an MCP server tool, fetches the public page you name, plus that site's `robots.txt`, sitemap, and `llms.txt`. Set `SUEDE_MCP_OFFLINE=1` to turn it off.
- `suede-patient-reviews` reads Apple's public App Store review feed for the apps you list.
- `suede-rea-healthcare` reads the public sitemap and articles of the site you name.
- `suede-rea-practice` reads open business listings from Overture Maps and the public homepages of the practices it finds.
- `suede-play-release` confirms your Google Play publishing access with Google's API, using the service account key you saved in your macOS Keychain for it. The check opens a Play edit and deletes it again.

Skills can also guide your agent through services you choose and already use, such as an ad account or an image tool. Your agent contacts those services directly.

**Data.** The plugin has no telemetry and no account, and it sends nothing to Suede. The [privacy policy](https://suedeai.ai/privacy) covers Suede's websites and services.

## Troubleshooting

- **A skill did not load:** name it in your request, for example "use suede-seo-audit on this page".
- **The MCP server did not start:** run `node --version` and install Node.js 22 or later.
- **The live page audit cannot reach a page:** confirm the URL is public and opens without a sign-in.

## Support

Open an issue at [github.com/JasonColapietro/suede-creator-skills](https://github.com/JasonColapietro/suede-creator-skills/issues). Development happens on that repository's `main` branch, and this branch holds the packaged plugin.

## License

Original work is MIT licensed. Adapted components keep their upstream licenses and credits, listed in [NOTICE.md](NOTICE.md).
