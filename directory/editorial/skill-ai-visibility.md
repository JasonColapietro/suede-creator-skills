# How to Get Your Agent Skill Found in Search and Cited by AI Assistants

By [Jason Colapietro](https://suedeai.ai/founder), Founder and CEO of Suede. Author of *Stake Your Claim*, *Proof as Infrastructure* and *The Human Authenticity Layer*, holder of the VoicePrint patent, and a builder of companies for two decades.

Reviewed December 30, 2026.

**Give your skill a clear example and a stopping point.** In a December 30 review of 4,008 third-party skills, only 166 (4.1%) earned points for both a quoted example and a boundary. Check your [skill report](https://skills.suedeai.ai/directory/check/) to see which signals the directory found.

## Why does discoverability matter for a skill?

A publisher has two audiences. A developer needs to know which problem the skill solves before installing it. An agent needs to know when to select it once it is installed. Give both a concrete example.

## What makes an agent choose your skill?

Write a description that makes the decision easy. For example, a metadata checker could say “Use for requests like ‘check the page title against the H1’. Report mismatches and suggest a revision. Do not use for a full site crawl.” Then test it with a matching request and a nearby task it should skip.

1. **A trigger.** Say when to use the skill, in the words people actually type.
2. **A boundary.** Name a related task the skill should skip and point to a better option.
3. **An example phrase.** Quote a request that should trigger the skill.

The [grading rubric](https://skills.suedeai.ai/directory/methodology/) checks for a quoted phrase and common boundary wording. These text checks can miss a valid description or match an unrelated quotation. Test how your agent actually chooses.

## What else raises a skill's quality score?

The directory publishes every component. The ones fully in a publisher's control:

- Pass the structural checks: frontmatter on line one, a lowercase hyphenated `name` that matches the folder, a 50 to 1,024 character description that says when to use it, a body of 500 lines or fewer, a declared license.
- Make the instructions specific enough to complete the task. Move long examples and supporting details into reference files.
- Declare `allowed-tools` and `compatibility` where relevant.
- Keep the repository current. The highest maintenance credit goes to a commit within 90 days of the scoring snapshot.

Skills scoring 80 to 99 get two README quality shields. Skills below 80 get a list of their largest open points on their listing page.

## How do search engines and AI assistants find skills?

Mostly through pages that already rank: GitHub repositories, curated "awesome" lists, skill directories and documentation sites. The Agent Skills Directory itself is built from eight curated lists plus accepted listing requests.

For Google, the rules are the same as for any page. Google Search Central says there are no additional requirements to appear in AI Overviews or AI Mode: the page must be indexed and eligible to show with a snippet, and no special schema.org markup is required. ([Google Search Central](https://developers.google.com/search/docs/appearance/ai-features))

What makes a page easy for a model to cite is the same thing that makes it easy for a person to skim: a direct answer at the top, question-shaped headings, specific facts, and the same product name everywhere.

## What should your skill's README include?

- One sentence at the top that says what the skill does and for whom.
- Copy-ready install commands for the agents you support.
- Two or three example prompts.
- What the skill reads, runs and sends: scripts, credentials, outside hosts.
- The license.
- Your directory badge, linked to your listing.

That last item closes a loop: your README links to an independent listing, the listing links back to your source, and both pages tell crawlers and models the same facts about the skill.

## How do I claim my listing and add the badge?

1. Find your skill in the [Agent Skills Directory](https://skills.suedeai.ai/directory/). If it is not there, [request a free listing](https://skills.suedeai.ai/directory/submit/).
2. Copy the badge snippet from your listing page. Every listed skill has one. Skills scoring 80 to 99 get a numeric and a letter quality shield.
3. Add it to your README. Each badge links to your listing.
4. Request badge verification. While the feature offer is open, eligible skills with a verified badge can receive a featured placement.

## Is there a quick way to check my skill's visibility?

Yes. The **Skill AI-visibility check** looks up your skill in the directory and shows its listing status, its score, the points it is missing, and a short checklist for the page where people will find it. It runs in your browser and sends nothing to Suede.

Run the [Skill AI-visibility check](https://skills.suedeai.ai/directory/check/).

## When should a team bring in help?

When the skill is part of a product, and the product needs to show up when buyers ask ChatGPT, Perplexity, Claude or Google for a recommendation. That goes past one README: it is your docs, your comparison pages, your entity consistency across the web, and measurement of which answers cite you.

Suede’s [SEO team](https://suedeai.agency/?utm_source=skills.suedeai.ai&utm_medium=guide&utm_campaign=skill-ai-visibility&utm_content=help-section) reviews which products AI recommends to potential buyers. [Request a free assessment](https://suedeai.agency/assessment?utm_source=skills.suedeai.ai&utm_medium=guide&utm_campaign=directory-publisher-guide&utm_content=inline).

## FAQ

### How do I get my skill listed in the Agent Skills Directory?

Submit the repository and the exact skills through the [listing form](https://skills.suedeai.ai/directory/submit/). A skill is listed when it passes required frontmatter, at least six of the seven graded checks and the license check, and meets the directory's license, policy, language and duplication rules.

### Does a higher score mean my skill ranks higher in Google?

No. The score measures structural evidence in the skill's files. It does show where a skill is likely to be skipped by an agent or a reader, and the fixes it suggests (clear description, boundary, example phrase) also make the skill easier to cite.

### Does llms.txt help AI assistants find my skill?

It can help agents and tools that read it find your documentation. Google states that no special file or markup is needed for its AI features. Treat llms.txt as a convenience for agent tooling, alongside a well-structured, indexable page.

### Why is my skill not on the directory?

The directory reads skills from its curated source lists and accepted listing requests. If your repository is in neither, request a listing. If your repository is listed but one skill is missing, that skill most likely missed a listing rule; the [methodology page](https://skills.suedeai.ai/directory/methodology/) lists every rule, and the listing form can request a fresh review.

### Can I remove my skill from the directory?

Yes. Use the same listing form to request a correction or removal.

## Quotable facts

- On December 30, 2026, we checked the [published reports](https://skills.suedeai.ai/directory/api/) for 4,008 third-party skills across 190 repositories. We excluded Suede’s own skills.
- Of those reports, 555 earned boundary points and 1,052 earned example points.
- Only 166 (4.1%) earned both. Another 2,567 (64.0%) earned neither.
- To reproduce the count, use the search index, exclude JasonColapietro/suede-creator-skills and count reports with positive points for both `boundary` and `example` in `quality.components`.
- These counts describe the saved skill files. They measure neither installs nor how often an agent picks the right skill.
