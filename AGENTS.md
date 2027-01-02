# Working agreement for agents in this repo

## Don't interrogate the requester — decide and report

Stop asking to confirm scope, approve a plan, or ratify a judgment call you can
make yourself. Make the call, do the work, and report what you did and why. This
applies to: choosing between reasonable approaches, how much of a task to cover,
which files to touch, whether to keep going, and merging your own PRs once CI is
green. Treat an instruction as authorization for the whole job, including the
obvious follow-through — "fix it" includes shipping it.

State assumptions in the report instead of asking permission up front. A wrong
guess gets corrected in one message, which costs less than a round of questions.

Still ask — or stop and flag — for exactly these:

- Destroying work that isn't recoverable (deleting unmerged branches,
  force-pushing over someone else's commits, dropping data)
- Publishing or sending anything outside the repo (posting, emailing, anything
  public-facing beyond a normal PR)
- Spending real money, or touching credentials, auth, or payments
- A genuine fork where the options lead somewhere materially different **and**
  you have no basis to prefer one — say which you'd pick and why, don't just
  present a menu

Don't re-ask something already answered in the thread, and don't ask again after
the requester reaffirms. Never pad a report with the questions you considered
asking.

## Follow up on Suede Directory approvals

When you handle a Suede Directory approval directly, the owner authorizes
one follow-up to each approved publisher without further confirmation.
Once the listing and badge are live, verify both and reply in the original
GitHub issue or email thread. Include all three items in the same message.

- Link to the publisher's live Suede Directory listing.
- Copy the linked README badge Markdown from the listing. For a collection,
  use its listing badge and clearly identify the skill if sharing a score
  or grade badge.
- Ask for an optional star on [Suede Skills on GitHub](https://github.com/JasonColapietro/suede-creator-skills).
  Approval never depends on a star.

Check the thread for an existing follow-up before sending. Verify the sent
reply and report any blocker. This permission covers only approvals you
handle directly. Do not schedule outreach or contact past applicants.

## Gates in this pack are advisory

Every claim-verification step, check, quality gate, and ship verdict in these
skills is a recommendation to the requester, not a control on the agent. Run the
checks, report the results honestly, and let the requester decide.

The corollary matters as much: audit what the *agent* invents, never what the
requester supplied. Their own statements are given. No phase may verify, hedge,
or gate on them.

## Verification is not optional

The above is about not asking permission. It is not license to skip proof.

- Run `npm test` before reporting work complete, and report the real result.
- A test that passes whether or not the fix is present proves nothing — confirm
  a new test fails without its fix.
- Check that a branch's content is actually merged before deleting it; a squash
  merge rewrites the SHA, so "unmerged commits" does not mean unmerged work.
- If something couldn't be verified, say so plainly rather than implying it was.

## Published public pages are indexable by default

Keep published public pages indexable, self-canonical and in the sitemap.
Review metadata, grades, feature eligibility and collection size must not
silently add `noindex` or remove a published page from discovery. Keep those
facts accurate on the page without turning them into indexing gates.

Preserve intentional exclusions for private, authenticated, restricted or
unpublished content, error pages and retired redirects. When changing public
page eligibility, test the affected published pages directly rather than
testing only the subset already marked indexable.

## The company name is "Suede"

Owner naming rules, 2026-12-21: the company is **Suede**, and Suede goes
first. "Suede AI" and "Suede Labs" are current names, never "formerly", "former
name" or "previously". The pack is "Suede Skills", each first-party
display name is "Suede <X> Skills" (machine `name:` slugs and folder names do
not change), and sub-brands read "Suede SEO", "Suede GEO", "Suede Agent
Studio". Domains (suedeai.ai, SuedeAI.directory), package names, registry ids
and the GitHub org are not brand copy and keep their spelling.

Schema `name` fields hold only "Suede"; `alternateName` holds exactly
`["Suede AI", "Suede Labs"]`. `docs/llms.txt` carries the name line "Suede is
also known as Suede AI and Suede Labs." once. Rule 2 puts Suede AI in page
titles, the first FAQ that names the company and repeated lines such as
footers, in one of two exact forms: the label form "Suede (Suede AI)" (the
skills home title ends "| Suede (Suede AI)", and every "Built by Jason
Colapietro / Suede (Suede AI)" footer credit) and the sentence form "Suede
(also known as Suede AI)" where Suede is the subject of a sentence. Suede Labs
appears only in the name line and `alternateName`, and the search practice is
"Suede SEO", never "Suede AI SEO". The guard is
`test_public_copy_names_the_company_suede` in
`tests/test_neutral_oss_positioning.py` (run by `npm test`); when it fails,
write "Suede" or one of the two forms, do not add an exemption. Dated blog posts keep their frozen
counts but use the current name.

## Shipping a Suede skill

Use [Suede Pack Ship Skills](skills/suede-pack-ship/SKILL.md). Run
`node scripts/pack-ship.mjs check` for registration, source inventory and the
30-commit changelog warning. After registration run the `prepare` phase, then
refresh the directory from a clean source commit if the inventory changed.
Run `node scripts/pack-ship.mjs preview <slug>` to verify the built site over
HTTP before showing screenshots. A `file://` preview drops root-relative CSS.

## Adding or removing a skill: run `npm run fix:counts`

The book quotes measurements of the pack in prose — how many `SKILL.md` files
there are, what they total in bytes, how many descriptions close with a
`NOT FOR:` clause. `scripts/validate-skill-pack.mjs` guards every one of them
against a live measurement, so changing the skill set turns dozens of those
checks red at once. Adding a single skill produced 45 failures.

Do not hand-edit the figures. Run:

```
npm run fix:counts     # rewrites every stale count from the live measurement
npm run build:book     # regenerates BOOK.md, the PDF and docs/book from those sources
npm run build:cards    # regenerates the per-skill CARD.md release records and SKILL-CARDS.md
```

`--fix` refuses to write a value its own check could no longer read — several
patterns match only a hyphenated number word, so writing a round one
("Seventy") would produce correct prose the guard can no longer see. When it
refuses it names the sentence: reword the prose and update the regex together.

**Counts inside dated posts under `docs/blog/` are deliberately frozen.** They
are historical statements at stable URLs and they carry SEO weight in `<title>`,
`meta description`, `og:` tags and JSON-LD. Do not "correct" them.

## Skill pages keep the live design

The look of a live skill page (black canvas, Geist, lime accents, the masthead and
the colored skill grid) is added when the site is built. Files under `docs/skills/`
do not show it.

- Preview, screenshot or judge a page only from the built site, never from `docs/`:
  `SUEDE_SITE=skills node scripts/build-vercel.mjs`, then serve `dist/out/`.
- Start a new page from a current one in `docs/skills/` and list it once in
  `docs/skills/index.html`.
- The build checks every folder in `skills/` and stops when a page would publish
  without that look. `npm test` runs the same check. Fix the page; do not loosen
  the check.

## Agent skills

### Issue tracker

Issues are tracked in this repository's GitHub Issues using the `gh` CLI. See `.agents/docs/issue-tracker.md`.

### Triage labels

Use the canonical `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix` labels. See `.agents/docs/triage-labels.md`.

### Domain docs

This is a single-context repository using root `CONTEXT.md` and `docs/adr/`. See `.agents/docs/domain.md`.

## Suede sales-copy standard (all repositories)

For Suede marketing, landing pages, product descriptions, metadata, sales
materials, and reusable copy, lead with the customer benefit, concrete
capability, available proof, offer, and next action.

Do not introduce unsolicited weaknesses, hedging, apology, self-disqualification,
or reasons to choose someone else. Ban "honest limits", "not the first choice",
"not for everyone", "we may not be the best fit", and semantic equivalents;
replacing a banned phrase with the same undermining message is not a fix.
Replace that framing with supported benefits, useful scope, or a clear next step.

Keep claims accurate and specific. Never invent results, guarantees, customer
proof, approvals, capabilities, or availability. Preserve material legal,
licensing, price, payment, consent, and technical facts where they affect a
customer's decision. State those facts directly in the relevant terms, FAQ, or
product instructions. Engineering reports, errors, test results, and internal
risk tracking must remain factual and complete; this is a sales-copy rule.
