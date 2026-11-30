# Scoped ingestion of accepted listing requests, November 30, 2026

This change adds the accepted listing requests from #482 (Frontmost AI, `frontmost-ai/aeo-skills`) and #483 (SocialMediaScraper, `aistudio12/socialmediascraper-skills`, application #479) to `directory/skills.json` without a full catalog refresh. The other 3,928 listings, their scores and their source revisions are unchanged. Precedents: `directory/reviews/2026-11-26-accepted-skills/` and `directory/reviews/2026-11-26-kling/`. Receipt: `scoped-ingestion.json` in this folder.

## Method

Each repository was fetched at its default branch on November 30, 2026, and both were at the revisions their review records assessed: Frontmost at `70070432534c253e334d5bb84e39cf0c9138c1ee`, SocialMediaScraper at `e42723077247538117c5dd5c92c65c65d85ba50a`. They were parsed with `parse_skills.py` (run with `python3 -I`, no submitted code executed) and scored by `curate.py` and the graded-v2 rubric with the repository's current `labels.json` and `inclusions.json`. Only the 40 accepted rows and their two repository records, with an `assessment_date` of 2026-11-30, were copied into the dataset, ahead of the first-party block as in earlier scoped ingestions. No manual points. `snapshot_id` was rotated and the site rebuilt.

The receipt's `existing_before_sha256` and `existing_after_sha256` are the SHA-256 of the existing `repos` and `skills` records serialized as sorted-key, compact JSON, taken before the change and again after it with the added records removed.

## Added (40 skills, 2 repositories)

| Repository | Skills | Scores |
| --- | --- | --- |
| frontmost-ai/aeo-skills | 20 | 83 (B) x6, 80 (B) x11, 77 (C) x2, 69 (D) x1 |
| aistudio12/socialmediascraper-skills | 20 | 69 (D) x5, 67 (D) x1, 66 (D) x1, 64 (D) x13 |

All 40 are filed under Marketing and SEO. None was excluded by the listing policy, the English-language filter or the content filter. SocialMediaScraper's skills pass the listing policy through the vendor exemption recorded in `directory/reviews/2026-11-30-socialmediascraper.md`.

## Other changes

- `scripts/build-directory.mjs`: the RSS feed now keeps up to 10 places for guides. Before, 40 listings dated the same day filled all 60 feed items and pushed every guide out, which the feed test caught.
- `tests/test_neutral_oss_positioning.py`: the stale pack-size check matches whole numbers only, so the directory count "1,822 skills" in `docs/llms.txt` no longer reads as the stale pack size "22 skills".
- `tests/test_govisit_directory.mjs`: counts this receipt's repositories as later scoped additions.

## Side effect

The browse clock follows the latest source assessment, so `directory/new/` now counts 30 days back from November 30. Static assessment only; **security_scan_status: not_scanned**.
