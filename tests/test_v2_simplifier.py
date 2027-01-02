"""Exercise the two helpers from an isolated checkout with only stdlib and Git."""
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

TOOLS = Path(__file__).resolve().parents[1] / "skills/suede-v2-simplifier/scripts"


class SimplifierTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)

    def run_tool(self, name, *args, code=0):
        result = subprocess.run([sys.executable, TOOLS / name, *args], cwd=self.root,
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, code, result.stderr or result.stdout)
        return result.stdout

    def test_compare(self):
        paths = ["expected.json", "before.json", "after.json"]
        for name in paths:
            (self.root / name).write_text('{"checkout":14,"paused":false}')
        self.assertTrue(json.loads(self.run_tool("check_cases.py", *paths))["matched"])
        (self.root / paths[-1]).write_text('{"checkout":13}')
        after = json.loads(self.run_tool("check_cases.py", *paths, code=1))["after"]
        self.assertEqual(after["missing"], ["paused"])
        self.assertEqual(after["mismatches"], ["checkout"])
        for invalid in ('{}', '{"bad":true,"bad":false}', '{"bad":NaN}'):
            (self.root / paths[-1]).write_text(invalid)
            self.run_tool("check_cases.py", *paths, code=2)

    def test_inventory(self):
        subprocess.run(["git", "init", "-q"], cwd=self.root, check=True)
        src = self.root / "src"
        src.mkdir()
        for name in ("a.py", "b.py"):
            (src / name).write_text("x = 1\n")
        (src / "external.py").symlink_to(self.root / "outside.py")
        before = self.run_tool("measure.py", "src")
        self.assertEqual(json.loads(before)["skipped"], ["src/external.py"])
        (self.root / "base.json").write_text(before)
        (src / "b.py").unlink()
        delta = json.loads(self.run_tool("measure.py", "--baseline", "base.json", "src"))
        self.assertEqual(delta["removed"], ["src/b.py"])
        self.assertEqual(delta["delta"]["duplicate_copies"], -1)
        self.run_tool("measure.py", "../", code=2)
        self.run_tool("measure.py", "--baseline", "base.json", "src/a.py", code=1)

    def test_security_pass_keeps_all_twenty_checks(self):
        skill = TOOLS.parent
        guide = (skill / "references/security-pass.md").read_text(encoding="utf-8")
        checks = re.findall(r"^\*\*(\d+)\. .+?(?=^\*\*\d+\. |^## |\Z)", guide, re.M | re.S)
        self.assertEqual(sorted(map(int, checks)), list(range(1, 21)))
        for block in re.findall(r"^\*\*\d+\. .+?(?=^\*\*\d+\. |^## |\Z)", guide, re.M | re.S):
            self.assertIn("- Prove it: ", block)
            self.assertIn("- Usual mistake: ", block)
        body = (skill / "SKILL.md").read_text(encoding="utf-8")
        section = body.split("## Security pass", 1)[1].split("\n## ", 1)[0]
        self.assertIn("references/security-pass.md", section)
        listed = re.findall(r"(?:\| |, )(\d+) ", section)
        self.assertEqual(sorted(map(int, listed)), list(range(1, 21)))

    def test_key_search_lists_files_without_values(self):
        guide = (TOOLS.parent / "references/security-pass.md").read_text(encoding="utf-8")
        pattern = re.search(r'^PATTERN="(.+)"$', guide, re.M).group(1)
        mask = re.search(r"sed -E '(.+)'$", guide, re.M).group(1)
        value = "x9" * 14
        git = ["git", "-c", "user.name=t", "-c", "user.email=t@example.test"]
        subprocess.run([*git, "init", "-q"], cwd=self.root, check=True)
        config = self.root / "config.js"
        config.write_text(f'export const PAY_KEY = "{value}";\n')
        subprocess.run([*git, "add", "."], cwd=self.root, check=True)
        subprocess.run([*git, "commit", "-qm", "one"], cwd=self.root, check=True)

        def run(*args):
            return subprocess.run(args, cwd=self.root, capture_output=True, text=True).stdout

        self.assertEqual(run("git", "grep", "-lE", pattern), "config.js\n")
        config.write_text("export const PAY_KEY = process.env.PAY_KEY;\n")
        subprocess.run([*git, "commit", "-qam", "two"], cwd=self.root, check=True)
        self.assertEqual(run("git", "grep", "-lE", pattern), "")
        history = run("git", "log", "--all", "--oneline", "--name-only", "-G", pattern)
        self.assertIn("config.js", history)
        self.assertNotIn(value, history)
        old = run("git", "show", "HEAD~1:config.js")
        shown = subprocess.run(["sed", "-E", mask], input=old, capture_output=True, text=True).stdout
        self.assertIn("[masked]", shown)
        self.assertNotIn(value, shown)
