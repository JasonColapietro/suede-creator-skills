"""Check scan completeness independently of the existing severity gate."""
from collections import Counter
from importlib.metadata import version
import os
import sys
import json
from pathlib import Path

from codex_plugin_scanner.integrations.cisco_skill_scanner import run_cisco_skill_scan


def check(root):
    print("Scanning", root.name, flush=True)
    catalog = json.loads((root / "mcp/catalog.json").read_text(encoding="utf-8"))
    names = sorted(entry["name"] for entry in catalog["skills"])
    skills = root / "skills"
    if not names or names != sorted(p.parent.name for p in skills.glob("*/SKILL.md")):
        raise SystemExit("Catalog and skill folders differ or are empty")
    # Keep cross-skill checks. The adapter checks each result path against
    # discovery and reports missing or duplicate rows as incomplete.
    scan = run_cisco_skill_scan(skills, mode="on", policy_name="balanced",
                                timeout_seconds=600, report_root=root)
    print(json.dumps(dict(status=scan.status.value, message=scan.message,
                          expected=len(names), scanned=scan.skills_scanned,
                          skipped=scan.skills_skipped, gaps=scan.analyzer_gaps,
                          analyzers=scan.analyzers_used, findings=scan.findings_by_severity)))
    for finding in scan.findings:
        print(json.dumps(dict(rule=finding.rule_id, severity=finding.severity.value,
                              path=finding.file_path, line=finding.line_number)))
    if (scan.status.value != "enabled" or scan.skills_scanned != len(names)
            or scan.skills_skipped or scan.analyzer_gaps or not scan.analyzers_used):
        raise SystemExit("Incomplete skill scan")
    return Counter((f.file_path, f.rule_id, f.severity.value) for f in scan.findings
                   if f.severity.value in ("critical", "high"))


def main():
    for package in ("hol-guard", "cisco-ai-skill-scanner"):
        print(package, version(package), flush=True)
    root = Path(__file__).resolve().parents[1]
    baseline = check(Path(sys.argv[1]).resolve())
    current = check(root)
    print(f"High/critical matches: {sum(baseline.values())} published, {sum(current.values())} current")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as report:
            report.write("## Cisco skill scan\n\n")
            report.write(f"Full catalog scanned. High or critical matches in 0.20.4: {sum(baseline.values())}. "
                         f"Matches in this revision: {sum(current.values())}.\n\n")
            report.write("Review the job log for paths and lines. The comparison rejects new matches "
                         "and changes to previously flagged files. HOL runs a separate MCP scan.\n")
    # Only unchanged files with identical findings can carry an existing match.
    for key, count in current.items():
        path, rule, severity = key
        if (not path or count > baseline[key]
                or (root / path).read_bytes() != (Path(sys.argv[1]) / path).read_bytes()):
            raise SystemExit(f"Review {severity} finding on new or modified source: {rule} {path}")


if __name__ == "__main__":
    main()
