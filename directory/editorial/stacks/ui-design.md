# Which agent skills should you stack to design a polished UI?

By [Jason Colapietro](https://suedeai.ai/founder), Founder and CEO of Suede. Author of *Stake Your Claim*, *Proof as Infrastructure* and *The Human Authenticity Layer*, holder of the VoicePrint patent, and a builder of companies for two decades.

Reviewed December 30, 2026.

**Short answer:** [impeccable](https://skills.suedeai.ai/directory/pbakaus/impeccable/impeccable/) from pbakaus/impeccable ({{score:pbakaus/impeccable/impeccable}}/100) is the backbone, with playbooks for hierarchy, typography, accessibility, responsive layouts, motion and UX copy, and about 379,000 installs recorded by the Vercel Skills CLI. [auteur](https://skills.suedeai.ai/directory/agiwhitelist/auteur/auteur/) from agiwhitelist/auteur ({{score:agiwhitelist/auteur/auteur}}/100) builds the whole experience as one design system, and [ui-animation](https://skills.suedeai.ai/directory/mblode/agent-skills/ui-animation/) from mblode/agent-skills ({{score:mblode/agent-skills/ui-animation}}/100) handles motion. Use superdesign to compare variants and web-artifacts-builder for a claude.ai artifact. The original stack also used anydesign to extract tokens from a reference. Its repository was unavailable when checked on December 13, 2026.

## The stack

Six skills, in score order. Scores come from the directory snapshot of {{snapshot}}, and install counts are the figures the Vercel Skills CLI published on November 2, 2026.

| Skill | Repository | Score | What it does |
| --- | --- | --- | --- |
| [auteur](https://skills.suedeai.ai/directory/agiwhitelist/auteur/auteur/) | [agiwhitelist/auteur](https://github.com/agiwhitelist/auteur) | {{score:agiwhitelist/auteur/auteur}}/100 | Designs and builds complete web experiences, including landing pages, cinematic scroll-directed sites and multi-screen products, as one consistent design system with generated assets. |
| [web-artifacts-builder](https://skills.suedeai.ai/directory/anthropics/skills/web-artifacts-builder/) | [anthropics/skills](https://github.com/anthropics/skills) | {{score:anthropics/skills/web-artifacts-builder}}/100 | Builds multi-component claude.ai HTML artifacts with React, Tailwind CSS and shadcn/ui, for artifacts that need state management, routing or shadcn/ui components. |
| [ui-animation](https://skills.suedeai.ai/directory/mblode/agent-skills/ui-animation/) | [mblode/agent-skills](https://github.com/mblode/agent-skills) | {{score:mblode/agent-skills/ui-animation}}/100 | Builds, reviews and measures UI motion, including springs, gestures, scroll effects, curve fitting from recordings and sparse interface sound. |
| [anydesign](https://skills.suedeai.ai/directory/avelikiy/great-cto/anydesign/) | avelikiy/great_cto (archived review) | {{score:avelikiy/great-cto/anydesign}}/100 | Analyzes images, websites and Figma files to extract their design and generate a design.md with a token system, component inventory and reconstruction notes. |
| [impeccable](https://skills.suedeai.ai/directory/pbakaus/impeccable/impeccable/) | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | {{score:pbakaus/impeccable/impeccable}}/100 | Guides frontend and native interface design through focused playbooks for hierarchy, typography, accessibility, responsive layouts, motion and UX copy. |
| [superdesign](https://skills.suedeai.ai/directory/superdesigndev/superdesign-skill/superdesign/) | [superdesigndev/superdesign-skill](https://github.com/superdesigndev/superdesign-skill) | {{score:superdesigndev/superdesign-skill/superdesign}}/100 | Designs or redesigns frontend UI, presentations and graphics on the Superdesign canvas using a choice of AI models, comparing results and exploring visual variants. |

## How to use it

1. Start with a screenshot or Figma file. Record the colors, type scale, spacing and reusable components in design.md. If you already have **anydesign**, you can use it to draft the inventory and then check each value against the reference.
2. Explore with **superdesign**. It designs or redesigns the UI on the Superdesign canvas with a choice of AI models, so you can compare results and look at visual variants before you commit to one direction. Pick the direction before you build; changing it later costs the whole build.
3. Build with **auteur**. It produces landing pages, cinematic scroll-directed sites or multi-screen products as one consistent design system with generated assets, which is what keeps screen twelve looking like screen one.
4. Audit with **impeccable**, one playbook at a time: hierarchy first, then typography, then accessibility and responsive layouts, then UX copy. Most polish problems are hierarchy problems wearing a color.
5. Add motion last with **ui-animation**: springs, gestures, scroll effects, curve fitting from recordings, and sparse interface sound. It also reviews and measures motion, so use it to remove animation as often as to add it.
6. If the deliverable is a claude.ai artifact, **web-artifacts-builder** builds multi-component HTML artifacts with React, Tailwind CSS and shadcn/ui, for the cases that need state management, routing or shadcn/ui components.

## Install the stack

Five commands remain available. The [anydesign review](https://skills.suedeai.ai/directory/avelikiy/great-cto/anydesign/) records the assessed files and license. Skip that installation while the original repository is unavailable.

```bash
npx skills add https://github.com/agiwhitelist/auteur
npx skills add https://github.com/anthropics/skills/tree/main/skills/web-artifacts-builder
npx skills add https://github.com/pbakaus/impeccable/tree/main/cursor-plugin/skills/impeccable
npx skills add https://github.com/mblode/agent-skills/tree/main/skills/ui-animation
npx skills add https://github.com/superdesigndev/superdesign-skill/tree/main/skills/superdesign
```

The [skills CLI](https://github.com/vercel-labs/skills) works for Claude Code, Codex, Cursor and other agents, and the five linked listings with current sources also explain how to copy the folders by hand.

## What to check before you install

- Licenses: auteur, ui-animation, anydesign and superdesign are MIT; impeccable and web-artifacts-builder are Apache-2.0. Confirm the license file in each repository before you ship generated assets.
- Services: superdesign works on the Superdesign canvas with a choice of AI models, so expect accounts and model access. anydesign reads Figma files when you point it at them, which means Figma access for that input. web-artifacts-builder targets claude.ai artifacts specifically.
- Read each SKILL.md before you enable it. The directory has not security scanned any skill, and a design skill that generates assets is still instructions and code running in your project.

## FAQ

### Is impeccable alone enough?

For an interface that already exists, often yes: it is a set of playbooks for fixing what is there, and at about 379,000 installs recorded by the Vercel Skills CLI it is the most installed skill in this stack by a wide margin. Run its playbooks in order and you will fix most of what a visitor notices first. For a new product you still need something to build with, which is where auteur or web-artifacts-builder come in.

### Do these skills work in Codex and Cursor?

Yes. All six use the [Agent Skills](https://agentskills.io/) format, so the same folder works in Claude Code, Codex, Cursor and any other agent that reads a SKILL.md. The five commands above point to available sources. For anydesign, consult the archived assessment.

### Does this stack cover mobile?

Partly. impeccable's playbooks cover frontend and native interface design, according to its summary, and you can extract a token system from a mobile screenshot by following the first step above. auteur, superdesign and web-artifacts-builder are web-first. If the product is a native app, start with those two and pick a framework-specific skill from the directory for the build.
