from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.ci_test_coverage import coverage


class TestCiCoverage(unittest.TestCase):
    def test_each_root_loads_a_module_once_and_browser_helpers_count(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp) / "tests"
            folder.mkdir()
            for name in ["shared", "browser", "orphan"]:
                (folder / f"test_{name}.mjs").touch()
            (folder / "test_host.mjs").write_text(
                "// import './test_orphan.mjs';\nimport './test_shared.mjs';\n"
                "import './test_bridge.mjs';\n")
            (folder / "test_bridge.mjs").write_text("import './test_shared.mjs';")
            (folder / "test_browser.mjs").write_text("await import('./test_client.mjs');")
            (folder / "test_client.mjs").touch()
            (folder / "test_copy.py").touch()
            scripts = {"ci": "npm test", "test": "node --test tests/test_host.mjs"}
            commands = ["npm ci --ignore-scripts", "npm run ci", "node tests/test_browser.mjs",
                        "python3 -m unittest discover -s tests -p 'test_*.py'",
                        "python3 tests/test_copy.py TestCopy.test_one"]

            def issues():
                return coverage(folder, commands, scripts)

            self.assertEqual(set(issues()), {"test_orphan.mjs"})
            self.assertEqual(issues()["test_orphan.mjs"], [])
            commands.append("node --test tests/test_orphan.mjs")
            self.assertEqual(issues(), {})
            commands += ["node --test tests/test_sh*.mjs",
                         "python3 -m unittest discover -s tests -p 'test_copy.py'"]
            self.assertEqual(set(issues()), {"test_shared.mjs", "test_copy.py"})
            self.assertTrue(all(len(paths) == 2 for paths in issues().values()))
