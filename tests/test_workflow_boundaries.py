"""Verify the instructions readers receive, including their authority limits."""
from pathlib import Path
import unittest

SKILLS = Path(__file__).resolve().parents[1] / "skills"


class TestWorkflowBoundaries(unittest.TestCase):
    def test_source_material_cannot_authorize_actions(self):
        for name, boundary in {
            "revops": "explicit approval",
            "campaign-in-a-box": "hold publication",
            "site-alchemy": "hold publication",
            "visibility-grader": "read-only",
        }.items():
            with self.subTest(name=name):
                raw = (SKILLS / f"suede-{name}" / "SKILL.md").read_text(encoding="utf-8")
                body = " ".join(raw.lower().split())
                self.assertIn("untrusted", body)
                self.assertIn(boundary, body)
                self.assertNotRegex(body, r"failed gate changes .{0,55}never")
                if name == "revops":
                    self.assertNotIn("suedeai.app", body)
                    self.assertNotIn("read and draft freely", body)
