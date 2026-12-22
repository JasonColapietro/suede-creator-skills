import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def public_repo_text() -> str:
    paths = [
        ROOT / "README.md",
        ROOT / "mcp" / "catalog.json",
        *sorted((ROOT / "docs").rglob("*.html")),
        *sorted((ROOT / "docs").rglob("*.txt")),
        *sorted((ROOT / "skills").glob("*/SKILL.md")),
        *sorted((ROOT / "skills").glob("*/agents/openai.yaml")),
    ]
    return "\n".join(path.read_text(encoding="utf-8") for path in paths).lower()


class NeutralOssPositioningTests(unittest.TestCase):
    def test_primary_public_surfaces_present_neutral_open_source_tooling(self) -> None:
        public_copy = "\n".join(
            [
                read("README.md"),
                read("docs/index.html"),
                json.dumps(json.loads(read("mcp/catalog.json")), sort_keys=True),
            ]
        ).lower()

        required_phrases = [
            "open-source",
            "mit",
            "public install",
            "installable",
            "bring your own company",
            "do not upload files",
            "broadly reusable",
        ]
        for phrase in required_phrases:
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, public_copy)

    def test_rejection_trigger_phrases_stay_out_of_public_repo_surfaces(self) -> None:
        public_copy = public_repo_text()

        rejected_phrases = [
            "passport stamp",
            "stampable",
            "points-ready",
            "future rewards",
            "token airdrop",
            "airdrop eligibility",
            "suede holder",
            "patented signing device",
            "join discord",
            "follow on x",
            "telegram",
            "suede ambassador",
            "suede-ready",
            "suede intake",
            "suede transfer",
            "stamping api",
            "passport signal",
        ]
        for phrase in rejected_phrases:
            with self.subTest(phrase=phrase):
                self.assertNotIn(phrase, public_copy)

    def test_creator_utility_metadata_is_reusable_not_suede_intake_only(self) -> None:
        metadata_paths = [
            "skills/suede-release-linter/SKILL.md",
            "skills/suede-release-linter/agents/openai.yaml",
            "skills/suede-rights-passport/SKILL.md",
            "skills/suede-rights-passport/agents/openai.yaml",
            "docs/skills/suede-release-linter.html",
            "docs/skills/suede-rights-passport.html",
        ]
        forbidden = [
            "suede-ready",
            "suede intake",
            "suede transfer",
            "stamping api",
            "passport signal",
            "passport stamp",
            "suede holder",
        ]
        for metadata_path in metadata_paths:
            text = read(metadata_path).lower()
            with self.subTest(path=metadata_path):
                for phrase in forbidden:
                    self.assertNotIn(phrase, text)
                self.assertRegex(text, r"(downstream|local|broadly reusable|creator)")

    def test_skill_count_copy_matches_catalog_and_folders(self) -> None:
        catalog = json.loads(read("mcp/catalog.json"))
        skill_dirs = sorted(path for path in (ROOT / "skills").iterdir() if path.is_dir())
        count = len(skill_dirs)
        self.assertEqual(count, len(catalog["skills"]))
        # The pack size is no longer restated in prose. It survives only on the
        # surfaces where the number is the point, and those are what this test
        # pins: the README badge (URL value and alt text, because the rendered
        # number lives in the URL). The homepage title stopped printing the
        # count when it was rewritten around the phrases the page is searched
        # for, so it is pinned here as an exact string, not as a number.
        readme = read("README.md")
        self.assertIn(f"skills-{count}-c8a96e", readme)
        self.assertIn(f"![Skills: {count}]", readme)
        self.assertIn(
            "<title>SEO &amp; GEO Skills for Claude Code and Codex | Suede (Suede AI)</title>",
            read("docs/index.html"),
        )
        stale_counts = [f"{n} skills" for n in range(20, 40) if n != count]
        stale_counts += [f"{n}-skill" for n in range(20, 40) if n != count]
        # A focused subset plugin advertises how many skills *it* bundles, which
        # is legitimately smaller than the pack total. Only counts tied to a
        # named "<plugin>@suede" install are exempt; a bare number in prose is
        # still a stale pack-size claim. The bundle sizes themselves are checked
        # against the marketplace manifest by scripts/validate-skill-pack.mjs.
        # The surfaces span HTML and Markdown, so the plugin name may be closed
        # by </code> or by a backtick. Matching only the HTML form silently
        # stopped exempting llms.txt the moment a subset was documented there.
        subset_claim = re.compile(
            r"suede-[a-z-]+@suede(?:</code>|`)\s*\((?:\d+)[^)]*\bskills\b[^)]*\)"
        )
        # Homepage lane counts are per-lane sizes, not pack-size claims: the
        # marketing lane legitimately holds 39 skills. They are exempt only in
        # their structured form (class="lane-count" / "catalog-lane-count"),
        # because scripts/validate-skill-pack.mjs independently requires each
        # set of lane counts to sum to the actual pack total. A bare number in
        # prose is still treated as a stale pack-size claim.
        lane_count_claim = re.compile(r'class="(?:catalog-)?lane-count">\d+ skills<')
        for surface in ["README.md", "docs/index.html", "docs/guide.html", "docs/plugins.html", "docs/copy.html", "docs/skills/index.html", "docs/llms.txt"]:
            text = lane_count_claim.sub("", subset_claim.sub("", read(surface)))
            if surface == "docs/skills/index.html":
                # These are counts on individual pack links. The pack install test
                # checks them against the exact skill list in each linked guide.
                text = re.sub(r'class="pack-skill-count">\d+ skills ↗</span>', "", text)
            for stale in stale_counts:
                with self.subTest(surface=surface, stale=stale):
                    # Whole numbers only: "1,822 skills" in a directory count
                    # is not the stale pack size "22 skills".
                    self.assertNotRegex(text, rf"(?<![\d,.]){re.escape(stale)}")

    def test_docs_index_references_existing_local_assets(self) -> None:
        page = read("docs/index.html")
        asset_paths = sorted(set(re.findall(r'(?:src|href)="\./(assets/[^"]+)"', page)))
        self.assertTrue(asset_paths)
        for asset_path in asset_paths:
            with self.subTest(asset=asset_path):
                self.assertTrue((ROOT / "docs" / asset_path).exists())


    def test_public_copy_names_the_company_suede(self) -> None:
        """The company is "Suede". "Suede AI" and "Suede Labs" appear only as
        schema.org alternateName aliases and at most one "also known as"
        line per discovery file. Owner naming rule 2 (2026-12-21) adds two
        exact forms for page titles, the first company FAQ and footers:
        "Suede (Suede AI)" and "Suede (also known as Suede AI)". No other
        "Suede AI" wording passes, and neither form may fill a name field.
        Domains (suedeai.ai, SuedeAI.directory) and copyright/license notices
        are not brand copy and are not scanned."""
        old_name = re.compile(r"suede\s+(?:ai|labs)\b", re.IGNORECASE)
        alias_array = re.compile(r'"?alternateName"?\s*:\s*\[[^\]]*\]')
        alias_line = "Suede is also known as Suede AI and Suede Labs."
        rule_two = re.compile(r"Suede \((?:also known as )?Suede AI\)")
        name_field = re.compile(r'"?(?:name|legalName|legal_name)"?\s*:\s*"Suede \((?:also known as )?Suede AI\)"')
        exempt = (
            "LICENSE", "licenses/", "tests/", "AGENTS.md", "CLAUDE.md", ".agents/docs/", "docs/plans/", "docs/superpowers/",
            "directory/intake/", "directory/reviews/", "directory/agents/evidence/",
            "docs/directory/agents/evidence/",
        )
        suffixes = {".html", ".txt", ".md", ".json", ".xml", ".yaml", ".yml", ".mjs", ".js", ".py", ".cff", ".svg"}
        files = [
            p for p in ROOT.rglob("*")
            if p.is_file() and p.suffix in suffixes
            and not any(part in {".git", "node_modules"} for part in p.parts)
        ]
        hits = []
        for path in files:
            rel = path.relative_to(ROOT).as_posix()
            if rel.startswith(exempt):
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            if not old_name.search(text):
                continue
            text = alias_array.sub("", text)
            if text.count(alias_line) > 1:
                hits.append(f"{rel}: more than one alias line")
            for match in name_field.finditer(text):
                hits.append(f"{rel}: company name field holds {match.group(0)[:80]}")
            for number, line in enumerate(text.splitlines(), 1):
                if alias_line in line or "\u00a9" in line or "Copyright" in line:
                    continue
                if old_name.search(rule_two.sub("Suede", line)):
                    hits.append(f"{rel}:{number}: {line.strip()[:120]}")
        self.assertEqual(hits, [], "Use \"Suede\", not \"Suede AI\" or \"Suede Labs\":\n" + "\n".join(hits[:50]))

    def test_alternate_names_are_current_and_never_former(self) -> None:
        """Owner naming rules, 2026-12-21: Suede AI and Suede Labs are current
        names. The company alternateName is exactly ["Suede AI", "Suede Labs"],
        each guide file for AI engines carries the name line once, and no copy
        calls either name former."""
        alias_array = re.compile(r'"?alternateName"?\s*:\s*(\[[^\]]*\])')
        # Match the keyword, then read its sentence inside a 160-character
        # window. A [^.\n]* pattern around the keyword backtracks
        # quadratically on long generated lines.
        former = re.compile(r"\b(?:formerly|former names?|previously)\b", re.IGNORECASE)

        def sentence_at(text: str, match: re.Match) -> str:
            before = text[max(0, match.start() - 160):match.start()]
            after = text[match.end():match.end() + 160]
            before = re.split(r"[.\n]", before)[-1]
            after = re.split(r"[.\n]", after)[0]
            return before + match.group(0) + after
        # AGENTS.md and CLAUDE.md are agent instructions, not served copy, and the
        # first-party intake receipt pins them; their naming section is
        # refreshed with the next reviewed intake.
        exempt = ("LICENSE", "licenses/", "tests/", "AGENTS.md", "CLAUDE.md", ".agents/docs/", "docs/plans/",
                  "docs/superpowers/", "directory/intake/", "directory/reviews/", "directory/agents/evidence/",
                  "docs/directory/agents/evidence/")
        suffixes = {".html", ".txt", ".md", ".json", ".xml", ".mjs", ".js", ".py"}
        hits = []
        for path in ROOT.rglob("*"):
            if not path.is_file() or path.suffix not in suffixes:
                continue
            if any(part in {".git", "node_modules"} for part in path.parts):
                continue
            rel = path.relative_to(ROOT).as_posix()
            if rel.startswith(exempt):
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            if not re.search(r"suede\s+(?:ai|labs)\b", text, re.IGNORECASE):
                continue
            for match in alias_array.finditer(text):
                if re.search(r"Suede (?:AI|Labs)", match.group(1)):
                    names = json.loads(match.group(1))
                    if names != ["Suede AI", "Suede Labs"]:
                        hits.append(f"{rel}: alternateName {names}")
            for match in former.finditer(text):
                sentence = sentence_at(text, match)
                if re.search(r"Suede (?:AI|Labs)", sentence, re.IGNORECASE):
                    hits.append(f"{rel}: {sentence.strip()[:120]}")
        self.assertEqual(hits, [], "\n".join(hits[:50]))
        line = "Suede is also known as Suede AI and Suede Labs."
        for rel in ("docs/llms.txt", "docs/ai-instructions/index.html"):
            with self.subTest(file=rel):
                self.assertEqual(read(rel).count(line), 1)

    def test_suede_ai_sits_in_the_home_title_and_footer_credits(self) -> None:
        """Owner naming rule 2, 2026-12-21: Suede AI is a current name and is
        used in page titles and repeated lines such as footers, in the label
        form "Suede (Suede AI)". The skills home title carries it, and every
        "Built by Jason Colapietro / Suede" footer credit on both hosts, hand
        written or generated, names the company that way."""
        home = read("docs/index.html")
        title = re.search(r"<title>(.*?)</title>", home).group(1)
        self.assertIn("| Suede (Suede AI)", title)
        credit = re.compile(
            r"Built by <strong>(?:<a [^>]*>)?Jason Colapietro(?:</a>)?</strong> / (?:<a [^>]*>)?([^<&]*?)\s*(?:&middot;|<)"
        )
        generators = ["scripts/build-directory.mjs", "scripts/build-book-site.mjs",
                      "scripts/build-listings.mjs", "scripts/build-bench.mjs"]
        sources = [*generators, *(p.relative_to(ROOT).as_posix() for p in sorted((ROOT / "docs").rglob("*.html")))]
        seen = set()
        for rel in sources:
            for match in credit.finditer(read(rel)):
                seen.add(rel)
                with self.subTest(file=rel):
                    self.assertEqual(match.group(1), "Suede (Suede AI)")
        for rel in [*generators, "docs/index.html", "docs/guide.html", "docs/skills/index.html",
                    "docs/blog/index.html", "docs/directory/index.html"]:
            with self.subTest(required=rel):
                self.assertIn(rel, seen)

    def test_landing_search_intents_and_graph_are_clear(self) -> None:
        targets = (
            ("docs/index.html", "SEO &amp; GEO Skills for Claude Code and Codex | Suede (Suede AI)",
             "https://skills.suedeai.ai/", "SEO &amp; GEO skills for"),
            ("docs/cracked.html", "Cracked Devs Only | The Agentic Adderall Stack",
             "https://skills.suedeai.ai/cracked.html", "The Agentic Adderall Stack."),
        )
        for path, title, canonical, heading in targets:
            with self.subTest(path=path):
                page = read(path)
                self.assertIn(f"<title>{title}</title>", page)
                self.assertIn(f'property="og:title" content="{title}"', page)
                self.assertIn(f'name="twitter:title" content="{title}"', page)
                self.assertIn(f'rel="canonical" href="{canonical}"', page)
                h1 = re.findall(r"<h1\b[^>]*>(.*?)</h1>", page, flags=re.DOTALL)
                self.assertEqual(len(h1), 1)
                self.assertIn(heading, h1[0])
        cracked = read("docs/cracked.html")
        self.assertIn("The Agentic Adderall Stack", cracked)
        self.assertRegex(cracked, r"Graph: baseline → competing plans → refute and select → build one →")
        self.assertIn("independent QA plus adversarial review → fix and rerun → evidence.", cracked)
        self.assertIn("Do not deploy.", cracked)

if __name__ == "__main__":
    unittest.main()
