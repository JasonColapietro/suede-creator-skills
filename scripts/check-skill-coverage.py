"""Check scan completeness independently of the existing severity gate."""
from importlib.metadata import version
import json
from pathlib import Path

from codex_plugin_scanner.integrations.cisco_skill_scanner import run_cisco_skill_scan


def main():
    root = Path(__file__).resolve().parents[1]
    catalog = json.loads((root / "mcp/catalog.json").read_text(encoding="utf-8"))
    names = sorted(entry["name"] for entry in catalog["skills"])
    skills = root / "skills"
    if not names or names != sorted(p.parent.name for p in skills.glob("*/SKILL.md")):
        raise SystemExit("Catalog and skill folders differ or are empty")
    for package in ("hol-guard", "cisco-ai-skill-scanner"):
        print(package, version(package), flush=True)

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
    print("Coverage verified. Review findings separately from coverage.")


if __name__ == "__main__":
    main()
