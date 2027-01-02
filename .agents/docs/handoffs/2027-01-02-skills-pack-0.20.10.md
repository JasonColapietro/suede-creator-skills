# Handoff: Suede Skills 0.20.10, 92 skills (2027-01-02)

## Where the pack stands

Suede Skills holds **92 skills** at version **0.20.10**. The same 92 are live on
skills.suedeai.ai, GitHub, PyPI (`suede-creator-skills`), npm
(`suede-skills-mcp`), the MCP Registry and suedeai.directory.

| Group on the catalog | Skills |
|---|---|
| Ship | 15 |
| Craft | 17 |
| Get found | 28 |
| Demand channels | 9 |
| Revenue & retention | 10 |
| Strategy & rights | 13 |
| **Total** | **92** |

The `suede-marketing` plugin carries 62 of them.

## Five new skills in 0.20.10

| Skill | What it does |
|---|---|
| `suede-camera-tricks` | Makes an AI shot look filmed by setting distance, height, lens, layers and movement first. |
| `suede-storytelling` | Turns true facts into a story people finish, and marks every fact that is still missing. |
| `suede-viral-formats` | Picks a post format from the reason people would share it, then builds the text and the picture. |
| `suede-content-factory` | Keeps short videos coming, from ideas that already worked to a board of what waits on you. |
| `suede-ugc` | Turns a topic into tall guide pages for a feed, in your colors, one idea to a page. |

Each has its own page on skills.suedeai.ai, and a graded listing (96 or 97, A)
with its own report and badge in the Suede Skills collection on
suedeai.directory.

## Two skills that gained new work

- **`suede-unslop-ui` (0.20.10):** a dashboard cleanup pass in
  `skills/suede-unslop-ui/references/dashboard-pass.md`. It clears a cluttered
  dashboard and keeps every filter, figure and feature.
- **`suede-v2-simplifier` (0.20.9):** 20 security checks in
  `skills/suede-v2-simplifier/references/security-pass.md`, run beside the
  old-versus-new comparison.

## Where the total is stated

Inside this repo, `npm run validate` compares every stated total with the
folders under `skills/` and fails on a mismatch. `npm run fix:counts` rewrites
them.

These places sit outside that check, so update them by hand when the total
changes:

| Place | File |
|---|---|
| GitHub "About" line of this repo | repository settings |
| suedeai.ai, AI development page | `Suede-AI-App/suede-home/src/app/ai-development/page.tsx` |
| suedeai.ai, About page and `/facts.json` | `Suede-AI-App/suede-home/src/lib/project-portfolio.ts` |
| map.suedeai.ai | `suede-map/index.html`, then `node scripts/build-llms-full.mjs` |
| GitHub profile kit | `.github/profile/README.md`, badge and sentence |
| Suede docs README | `Suede-AI/suede-docs/README.md` and its mirror `JasonColapietro/suede-docs` |

Totals in release notes, dated audits, dated awards and the article "71 skills
installed" record what was true on their date. Leave them as written.

## Adding the next skill

1. Add the folder under `skills/` and its entry in `mcp/catalog.json`.
2. Bump the version, because installs update only when it changes.
3. Commit the source, then run
   `node scripts/pack-ship.mjs directory <citations.json> <YYYY-MM-DD>` and
   commit the receipt it writes. It pins that source commit, so merge with a
   merge commit and never a squash.
4. Release to PyPI and npm only on the owner's yes to that release.
5. Update the places in the table above and refresh this handoff.
