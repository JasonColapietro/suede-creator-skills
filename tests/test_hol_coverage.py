"""Release PRs include thousands of generated directory files before skills/."""
import unittest
from pathlib import Path

import yaml


class SkillCoverageTests(unittest.TestCase):
    def test_large_changes_cannot_hide_skill_changes(self):
        workflow = yaml.load(Path(".github/workflows/skill-coverage.yml").read_text(),
                             Loader=yaml.BaseLoader)
        triggers = workflow["on"]
        self.assertIn("pull_request", triggers)
        self.assertFalse(triggers["pull_request"])
        self.assertEqual(triggers["push"], {"branches": ["main"]})
        self.assertIn("workflow_dispatch", triggers)
        job = workflow["jobs"]["coverage"]
        self.assertNotIn("if", job)
        self.assertNotIn("continue-on-error", job)
        steps = [s for s in job["steps"] if "scripts/check-skill-coverage.py" in s.get("run", "")]
        self.assertEqual(len(steps), 1)
        self.assertNotIn("if", steps[0])
        self.assertNotIn("continue-on-error", steps[0])
