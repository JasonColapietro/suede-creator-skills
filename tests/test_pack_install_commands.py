"""Check the two public install commands against their published memberships."""

import re
import shlex
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]

# From the Open GEO SOURCE.lock revision linked in its pack README.
OPEN_GEO = """
suede-seo-audit suede-ai-seo suede-visibility-grader suede-programmatic-seo
suede-content-strategy suede-directory-submissions suede-analytics suede-competitors
suede-competitor-profiling suede-copy suede-site-alchemy suede-free-tools
suede-public-relations suede-aso suede-image suede-marketing-loops suede-video
suede-social suede-launch-packaging suede-newsroom suede-lead-magnets
suede-product-marketing suede-ship-copy
""".split()


class PackInstallCommands(unittest.TestCase):
    def test_both_packs_ask_for_stars_on_the_central_repository(self):
        repo = "https://github.com/JasonColapietro/suede-creator-skills"
        readme = (ROOT / "README.md").read_text()
        [badge_target] = re.findall(r"\[!\[GitHub stars\]\([^)]+\)\]\(([^)]+)\)", readme)
        self.assertEqual(badge_target, repo)
        for pack in ("open-geo", "rea"):
            with self.subTest(pack=pack):
                readme = (ROOT / "packs" / pack / "README.md").read_text()
                stars = re.findall(r"\[Star [^\]]+\]\(([^)]+)\)", readme)
                self.assertEqual(stars, [repo])

    def test_readmes_install_exactly_the_named_skills_from_the_central_repository(self):
        packs = {"open-geo": OPEN_GEO, "rea": ["suede-reverse-engineer-anyone", "suede-app-rea"]}
        catalog = (ROOT / "docs/skills/index.html").read_text()
        github_readme = (ROOT / "README.md").read_text()
        for pack, expected in packs.items():
            with self.subTest(pack=pack):
                readme = (ROOT / "packs" / pack / "README.md").read_text()
                [command] = re.findall(r"^```sh\n(.+?)\n```$", readme, re.MULTILINE | re.DOTALL)
                args = shlex.split(command.replace("\\\n", " "))
                self.assertEqual(args[:5], ["npx", "--yes", "skills@1.9.1", "add", "JasonColapietro/suede-creator-skills"])
                selected = [name for flag, name in zip(args, args[1:]) if flag == "--skill"]
                self.assertCountEqual(selected, expected)
                guide = f"https://github.com/JasonColapietro/suede-creator-skills/tree/main/packs/{pack}#install"
                [link] = re.findall(rf'<a href="{re.escape(guide)}">(.*?)</a>', catalog, re.DOTALL)
                self.assertIn(f'<span class="pack-skill-count">{len(selected)} skills ↗</span>', link)
                pack_link = f"(packs/{pack}/README.md#install)"
                [row] = [line for line in github_readme.splitlines() if line.startswith("|") and pack_link in line]
                self.assertEqual(row.strip("|").split("|")[-1].strip(), str(len(selected)))
                for name in selected:
                    manifest = (ROOT / "skills" / name / "SKILL.md").read_text()
                    self.assertIn(f"\nname: {name}\n", manifest)
