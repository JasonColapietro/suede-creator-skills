# Account Cleanup: accepted scope

Application [#578](https://github.com/JasonColapietro/suede-creator-skills/issues/578) · Decision: December 21, 2026.

**Accepted for the next regular catalog refresh, subject to the existing checks. No grade or publication date assigned.**

The instruction finds forgotten personal accounts in inboxes the user has connected, builds a private Keep, Review or Delete overview, and handles account closures and data erasure requests for the profiles the user approves. New runs start read-only. Work, shared and other people's accounts stay out of scope, mail and web content are treated as untrusted evidence, and credentials, identity documents and required confirmations stay with the owner. The two bundled Python scripts import only the standard library and contain no network calls. This decision covers the single requested `account-cleanup` folder; the packaged copies under `dist/` are not part of the listing.

Pinned-scope check: the unchanged directory parser and curator admitted the requested skill in an isolated eligibility run.

Pinned source reviewed:

- [account-cleanup](https://github.com/jeffreymooiweer/account-cleanup-skill/blob/8f549f97910a05dda4ebbe30723486987f6c9bac/account-cleanup/SKILL.md)
- [Execution guide](https://github.com/jeffreymooiweer/account-cleanup-skill/blob/8f549f97910a05dda4ebbe30723486987f6c9bac/account-cleanup/references/execution.md)
- [ledger.py](https://github.com/jeffreymooiweer/account-cleanup-skill/blob/8f549f97910a05dda4ebbe30723486987f6c9bac/account-cleanup/scripts/ledger.py)
- [License](https://github.com/jeffreymooiweer/account-cleanup-skill/blob/8f549f97910a05dda4ebbe30723486987f6c9bac/LICENSE): MIT.

Source inspection only. No applicant code was executed, no account was connected and no runtime or security certification is implied. Acceptance does not establish a live listing or Featured placement.
