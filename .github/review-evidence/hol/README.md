# Suede Skills scanner review · 2026-12-30

The [HOL report](https://hol.org/registry/plugins/suede%2Fsuede-skills/trust)
covered [0.20.2](https://github.com/JasonColapietro/suede-creator-skills/commit/4ae76b4e061d538a93563f0d3dcd3600698e05d8).
It completed 65 of 68 checks. Cisco's skill scan was incomplete. The separate
MCP rules reported 105 high matches on 58 files. All 58 files had the same
contents at 0.20.4. These are static matches, and the report provides file
paths without a data flow trace. The observations below apply to that snapshot.

## MCP review

| Area | High matches | Review and response |
| --- | ---: | --- |
| Open Web Foundation | 20 | The action passes inputs as arguments. The repository audit detects secret formats and withholds values. HTML and robots parsing and test strings account for script references. The offline reader now resolves candidate files before checking the site boundary, including index pages and aliases. |
| Graph Flo XR | 16 | Worktree helpers pass argument arrays to Git and validate paths. The gate intentionally runs project commands in a macOS sandbox. It now forwards only named toolchain and locale settings, then sets private home, temporary and cache paths. Run it only on authorized projects. |
| SEO Audit | 12 | Page metadata and test inputs contain HTML. The overlap checker rejects credentials in URLs. The offline writer stages files before publishing a report. Keep untrusted HTML as data. |
| Reverse Engineer Anyone, ASO, Competitor Profiling, Customer Research and Prospecting | 26 | The shared collector fetches public sources, verifies the allowed host on redirects and emits CSV. The timeline tool processes local files. The repeated SQL labels do not identify a database call in these collectors. Keep output paths under user control. |
| Play Release | 3 | Preflight intentionally reads the selected Keychain item. Use the system security executable, require Google's token endpoint before signing, refuse redirects and omit remote error bodies. The tests use doubles and never open a Play edit. |
| Healthcare library | 3 | The crawler parses public article text. It now confines nested sitemaps, article URLs and redirects to the original scheme, hostname and port and bounds decompressed input. Use the final canonical sitemap URL. |
| Practice research and patient reviews | 7 | Practice research uses a constant DuckDB setup statement and typed expressions for the query. The review classifier matches words such as password in public comments. These match types alone do not show SQL injection or a credential read. |
| Directory scripts | 4 | A failed public fetch can retry with explicit proxy and certificate settings. The interests writer uses a private temporary file and atomic replacement. Review proxy trust separately from directory content. |
| Rights Passport, Release Linter and Clip to Guide | 8 | Local packaging and validation require file access. Credential names appear in exclusion rules. Keep source and output folders separate and review the inventory before transfer. |
| V2 Simplifier | 1 | The inventory uses literal Git path arguments, skips symlinks and checks canonical paths. |
| Ship Copy, Ops Architecture, SMS and Video | 5 | Review instructions and evaluation data contain examples of risky text. They are separate from tool authorization. Publishing still requires an explicit user request. |

Counts by rule family were 33 script, 33 system, 28 credential, nine SQL and
two tool-poisoning matches. No scanner exclusions were added. Keep the report
open for external review until HOL identifies the new revision and coverage.

## Independent Cisco skill scan

[Run 52680142430](https://github.com/JasonColapietro/suede-creator-skills/actions/runs/52680142430)
covered 86 of 86 skills at 0.20.4 with no skips or analyzer gaps. All 20
critical matches were for Node child processes. Fourteen were test calls.
The six runtime locations were Open Web Foundation's repository inventory
and Graph Flo XR's apply-patch, candidate-audit, diff-digest, gate-sandbox
and scout-setup helpers. The sandbox is the deliberate command execution
boundary. The other helpers use argument arrays. Future changes to a flagged
file, new findings and incomplete scans fail the comparison.

Use the [coverage workflow](../../workflows/skill-coverage.yml) for a fresh
comparison. Confirm the job reports the entire catalog, check the paths in
its log, and compare the exact commit on HOL separately. A successful
comparison does not clear HOL's MCP findings or verify ownership.
