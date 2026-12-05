# Suede REA

Use dated public evidence to reconstruct how a product or creator grew, or inspect a packaged mobile app to trace where a feature lives. The REA pack combines two skills from Suede Skills.

[Install this pack](#install) · [Star Suede Skills on GitHub](https://github.com/JasonColapietro/suede-creator-skills)

| Skill | Use it to |
| --- | --- |
| [Suede Reverse Engineer Anyone Skills](../../skills/suede-reverse-engineer-anyone/SKILL.md) | Build a timeline of launches, content and distribution from public sources. |
| [Suede App REA Skills](../../skills/suede-app-rea/SKILL.md) | Identify the Android split or iOS bundle that owns a declaration or method in a supplied build. |

## Install

Run this in the project where you will use the pack. The command installs both skills for Codex. For Claude Code, change `--agent codex` to `--agent claude-code`.

```sh
npx --yes skills@1.9.1 add JasonColapietro/suede-creator-skills --agent codex -y \
  --skill suede-reverse-engineer-anyone --skill suede-app-rea
```

Start a fresh agent session in the project. Ask `suede-reverse-engineer-anyone` to trace a launch using dated public sources, or give `suede-app-rea` a local APK or IPA and ask which component declares a capability.
