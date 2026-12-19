"""Exercise the two helpers from an isolated checkout with only stdlib and Git."""
import json
from pathlib import Path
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
