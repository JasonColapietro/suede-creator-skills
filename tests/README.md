# Tests

`npm test` runs the suite. `npm run ci` runs it plus the packaging checks CI adds. Use a full clone:
`tests/test_first_party_scores.mjs` reads pinned source commits from Git history, and in a shallow
clone `git fetch --depth=1000 origin main` is enough.

## How a test file joins `npm test`

Most new test files join through an import, not through `package.json`.

`package.json` is a root file of the published pack, so the first-party intake receipt in
`directory/intake/` pins its SHA-256. Editing it fails `tests/test_first_party_scores.mjs` until a new
intake is recorded with `scripts/directory/first_party.py`, which also regenerates thousands of
directory reports. The test scripts in `package.json` therefore stay byte-for-byte, and a new file is
imported by a test file that already runs:

```js
// tests/test_directory_seo.mjs
import "./test_directory_browse.mjs";
```

`node --test` registers every test in the imported file as part of the importing file's run. Do not
also list an imported file in `package.json`: its tests would run twice.

Files that currently host imports:

| Host file | Runs in | Imports tests for |
| --- | --- | --- |
| `test_directory_seo.mjs` | `test:directory` | directory page templates, browse pages, applications, Q&A pages, kind bar, rebuild, publisher routes, repository utility, workflow builder and recommender, publisher profiles, compact listings and saved comparisons |
| `test_directory_site.mjs` | `test:directory` | directory maker claims, publishing and alerts, agents catalog, ungraded agents, share pages |
| `test_directory_reports.mjs` | `test:directory` | editorial ratings, GoVisit publisher intake and the dataset receipt chain |
| `test_featured_projects.mjs` | `test:directory` | featured projects, application acceptances, SEO Skill Bench |
| `test_first_party_branding.mjs` | `npm test` | founder recognition, visibility scope, skills-site structured data and blog images |
| `test_directory_browser.mjs` | `test:directory:browser` (a separate CI job, not `npm test`) | Playwright checks, from the `*_browser.mjs` and `*_client.mjs` helpers |

Python tests (`tests/test_*.py`) need no wiring: `npm run test:python` discovers every file matching
that pattern.

## Checking that a file runs

Run `python3 scripts/ci_test_coverage.py` with the CI parser dependencies installed.
It warns about top-level `tests/test_*.mjs` and `tests/test_*.py` files with zero or
multiple runners. It follows the pack workflow's npm scripts, Node entry points,
literal local imports, browser helpers and Python discovery patterns. An individual
Python smoke method is separate from a full-file run. Each Node entry has its own
import cache. If the workflow adopts a different runner or dynamic paths, extend
the checker and its fixtures to recognize them. Warnings are advisory.

```bash
grep -n "test_example.mjs" package.json .github/workflows/*.yml tests/*.mjs
```

A file that appears nowhere in that output runs in neither `npm test` nor CI, unless a pattern picks
it up: `npm run test:python` discovers `tests/test_*.py`. A new `tests/test_maker*.mjs` file needs an
import like any other; a test in `test_directory_site.mjs` fails until it has one.

## When a new npm script is unavoidable

Changing `package.json` takes a first-party intake in the same pull request: commit the
`package.json` change, run `scripts/directory/first_party.py` against that commit, rebuild with
`npm run build:directory`, and merge with a merge commit so the pinned source revision stays on
`main`. A squash merge drops that commit and fails `tests/test_first_party_scores.mjs`.
