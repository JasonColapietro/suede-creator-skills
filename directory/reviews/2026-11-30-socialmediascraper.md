# SocialMediaScraper: accepted scope and source review

Application: [issue #479](https://github.com/JasonColapietro/suede-creator-skills/issues/479). Assessed November 30, 2026 at [e42723077247538117c5dd5c92c65c65d85ba50a](https://github.com/aistudio12/socialmediascraper-skills/tree/e42723077247538117c5dd5c92c65c65d85ba50a). Scope: all twenty MIT-licensed skills under `skills/`. The application named seventeen and asked for "all"; three more (`social-media-campaign-report`, `social-media-content-brief`, `social-media-faq-research`) were added on November 30 before this assessment and pass the same checks, so they are included.

## Assessment

All twenty skills pass required frontmatter and six of seven graded checks when parsed with `scripts/directory/parse_skills.py` and checked with `grade.run_checks`: name format, name matching its folder, description length, a body of 500 lines or fewer (28 to 56 lines each), a declared license (repository `LICENSE`, MIT) and a commit within 12 months (November 30, 2026). The description trigger check does not pass for any of them, because no description says when to use the skill. That still meets the structural listing threshold. All descriptions are in English and none trips the content filter. The rubric is unchanged; the skills are scored by the existing graded-v2 pipeline at the next catalog refresh, with no manual points.

## Listing policy

Every skill gets its data from SocialMediaScraper, the publisher's own hosted service for public social media data. Under the ordinary policy, six skills (`socialmediascraper-api`, `threads-topic-research`, `tiktok-creator-shortlist`, `x-brand-conversation-research`, `youtube-sponsor-research`, `youtube-video-evidence-brief`) trip rule 3, "has scraping a third-party site as its main job". On the owner's approval, the repository is added to `POLICY_VENDOR_REPOS` in `scripts/directory/curate.py` as a vendor's skills for its own service, the same route as Apify, Browserbase, Firecrawl and Geekflare. That exemption covers rules 2 and 3 only. None of the twenty trips rule 1 (posting, messaging or account automation) or rule 4 (collecting people's personal data from a social network) under the published patterns, and rule 4 continues to apply to future revisions.

## Accepted scope

`directory/inclusions.json` records the repository, the twenty-skill allowlist and the exact `skills/<name>` paths. The repository's `.claude-plugin/` manifests, README and `docs/integration-guide.md` are outside this approval. Future additions are outside this approval. All twenty are filed under Marketing and SEO in `labels.json`.

## Data flow and requirements

Each skill is a single `SKILL.md` of instructions with no bundled scripts, references or assets. Each tells the agent to use SocialMediaScraper's hosted MCP server at `socialmediascraper.org/mcp` (OAuth in the browser, or the user's own API key in an `Authorization` header) or its REST API with an `x-api-key` header. `socialmediascraper.org` is the only service host named; the other links point to GitHub. Data requests need an account and a prepaid USD balance at per-operation prices. The skills tell the agent to quote each operation, pass a maximum price, use idempotency keys for retries, not recharge the account, treat returned content as untrusted data and not fabricate records. They read public profiles, posts, comments, transcripts, ad library records and shop listings, and state that they do not post, message, control accounts or collect private messages. These requirements are published as the listing notes in `notes.json`.

Two points for readers: several skills point the agent to `socialmediascraper.org/SKILL.md` and the live OpenAPI file for REST details, which can change after this review; and the API key variable is named `SOCIALMEDIASCRAPER_API_KEY` in some files and `SOCIALSCRAPER_API_KEY` in others. Creator discovery and shortlist skills retrieve individual creators' public profiles; the platforms' own terms govern use of that data.

This was structural assessment and targeted read-only source inspection. No submitted code, API call, account sign-in or paid request was run. No full malware/security scan or runtime validation was performed. **security_scan_status: not_scanned.**

## Editorial disposition

Accepted for the next scored-catalog refresh. No Featured placement, grade claim or security certification is part of this decision. The owner's reply on the application gives the maintainer the listing badge snippet and a link to star this repository.
