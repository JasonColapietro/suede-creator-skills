"""install.sh lands every skill, with or without rsync on the machine."""

import os
import shlex
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILLS = sorted(p.name for p in (ROOT / "skills").iterdir() if (p / "SKILL.md").is_file())
# Every command install.sh needs apart from rsync, claude and git.
TOOLS = ["dirname", "basename", "mkdir", "cp", "rm", "grep"]


class InstallScriptTests(unittest.TestCase):
    def test_installs_every_skill_without_rsync(self):
        with tempfile.TemporaryDirectory() as tmp:
            home, bin_dir = Path(tmp, "home"), Path(tmp, "bin")
            bin_dir.mkdir()
            for tool in TOOLS:
                # Each shim restores the caller's PATH, so only rsync goes missing.
                shim = bin_dir / tool
                shim.write_text(f'#!/bin/sh\nPATH={shlex.quote(os.environ["PATH"])} exec {shlex.quote(shutil.which(tool))} "$@"\n')
                shim.chmod(0o755)
            target = home / ".claude" / "skills"
            (target / "suede-copy").mkdir(parents=True)
            (target / "suede-copy" / "stale.md").write_text("old")
            (target / "my-own-skill").mkdir()
            (target / "my-own-skill" / "SKILL.md").write_text("mine")

            run = subprocess.run(
                [shutil.which("bash"), str(ROOT / "install.sh")],
                env={"HOME": str(home), "PATH": str(bin_dir)}, capture_output=True, text=True,
            )

            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertIn(f"Installed {len(SKILLS)} skills", run.stdout)
            self.assertEqual(sorted(p.name for p in target.iterdir()), sorted([*SKILLS, "my-own-skill"]))
            self.assertEqual((target / "my-own-skill" / "SKILL.md").read_text(), "mine")
            self.assertFalse((target / "suede-copy" / "stale.md").exists())
            for name in SKILLS:
                self.assertTrue((target / name / "SKILL.md").is_file(), name)
            self.assertEqual(len(list((home / ".claude" / "agents").glob("suede-graph-flo-xr-*.md"))), 6)


if __name__ == "__main__":
    unittest.main()
