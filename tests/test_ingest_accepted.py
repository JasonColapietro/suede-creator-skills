"""The weekly refresh lists every accepted applicant the catalog has not picked up."""

import importlib.util
import json
import os
import subprocess
import sys
import unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SCRIPT = os.path.join(ROOT, "scripts", "directory", "ingest-accepted.py")
sys.path.insert(0, os.path.join(ROOT, "scripts", "directory"))
spec = importlib.util.spec_from_file_location("ingest_accepted", SCRIPT)
ingest = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ingest)


def load(rel):
    with open(os.path.join(ROOT, rel)) as f:
        return json.load(f)


class IngestAcceptedTest(unittest.TestCase):
    def test_pending_is_every_accepted_repository_without_records(self):
        data = {"repos": {"Owner/Listed": {}}}
        inclusions = {"repositories": ["owner/listed", "owner/waiting", "Other/New"]}
        self.assertEqual(ingest.pending(data, inclusions), ["owner/waiting", "Other/New"])

    def test_the_weekly_refresh_runs_the_ingestion_before_the_build(self):
        with open(os.path.join(ROOT, ".github", "workflows", "directory-weekly.yml")) as f:
            workflow = f.read()
        step = workflow.index("python3 scripts/directory/ingest-accepted.py")
        self.assertLess(workflow.index("-r .github/test-requirements.txt"), step)
        self.assertLess(step, workflow.index("npm run build:directory"))

    def test_the_weekly_refresh_rebuilds_the_bench_after_installs(self):
        with open(os.path.join(ROOT, ".github", "workflows", "directory-weekly.yml")) as f:
            workflow = f.read()
        self.assertLess(workflow.index("node scripts/directory/installs.mjs"), workflow.index("node scripts/build-bench.mjs"))

    def test_dry_run_only_reports(self):
        before = open(os.path.join(ROOT, "directory", "skills.json")).read()
        out = subprocess.run([sys.executable, SCRIPT, "--dry-run"], capture_output=True, text=True, check=True).stdout
        self.assertTrue(out.strip())
        self.assertEqual(open(os.path.join(ROOT, "directory", "skills.json")).read(), before)


if __name__ == "__main__":
    unittest.main()
