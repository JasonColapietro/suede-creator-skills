# Suede Open GEO

Audit a site change, inspect what AI answers cite, and plan improvements to search visibility. This pack selects 23 skills from the Suede Skills repository, following the published [Open GEO membership](https://github.com/JasonColapietro/open-geo/blob/12aad09c2cb6643d53ad4d67750527fc0da2271b/SOURCE.lock).

[Install this pack](#install) · [Star Suede Skills on GitHub](https://github.com/JasonColapietro/suede-creator-skills)

## Install

Run this in the project you want to audit. The command installs the 23 selected skills for Codex. For Claude Code, change `--agent codex` to `--agent claude-code`.

```sh
npx --yes skills@1.9.1 add JasonColapietro/suede-creator-skills --agent codex -y \
  --skill suede-seo-audit --skill suede-ai-seo --skill suede-visibility-grader \
  --skill suede-programmatic-seo --skill suede-content-strategy --skill suede-directory-submissions \
  --skill suede-analytics --skill suede-competitors --skill suede-competitor-profiling \
  --skill suede-copy --skill suede-site-alchemy --skill suede-free-tools \
  --skill suede-public-relations --skill suede-aso --skill suede-image \
  --skill suede-marketing-loops --skill suede-video --skill suede-social \
  --skill suede-launch-packaging --skill suede-newsroom --skill suede-lead-magnets \
  --skill suede-product-marketing --skill suede-ship-copy
```

Start a fresh agent session in the project. To check a release, give the agent the before-and-after HTML and ask `suede-seo-audit` to identify changes to indexing directives, canonical URLs and internal links.
