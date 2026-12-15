#!/usr/bin/env python3
"""List accepted applicants that the catalog has not picked up yet.

An accepted directory application adds its repository to
directory/inclusions.json. The weekly refresh updates installs and stars but
does not re-parse the catalog, so without this step an accepted repository
waits for a full catalog rebuild before it is listed and graded.

This step finds every accepted repository with no records in
directory/skills.json, clones it at its current default branch, runs the
unchanged parser and curator on it alone at the catalog's existing snapshot
date, and appends the resulting records. Every other record, the snapshot date
and the score method stay exactly as they were, so the existing catalog is
untouched. The build then gives the new skills their pages, grades and badges.

    python3 scripts/directory/ingest-accepted.py            # ingest and write
    python3 scripts/directory/ingest-accepted.py --dry-run  # report only
"""

import argparse
import datetime as dt
import hashlib
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)
from curate import dataset_text  # noqa: E402

SKILLS = os.path.join(ROOT, "directory", "skills.json")
INCLUSIONS = os.path.join(ROOT, "directory", "inclusions.json")
LABELS = os.path.join(ROOT, "directory", "labels.json")


def records_digest(data, skip):
    """sha256 of sorted-key compact JSON of {repos, skills} without the skipped repositories."""
    skip = {r.lower() for r in skip}
    body = {"repos": {k: v for k, v in data["repos"].items() if k.lower() not in skip},
            "skills": [s for s in data["skills"] if s["repo"].lower() not in skip]}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()


def receipt_path(assessed):
    return os.path.join(ROOT, "directory", "reviews", f"{assessed}-accepted-applicants", "scoped-ingestion.json")


def pending(data, inclusions):
    listed = {repo.lower() for repo in data["repos"]}
    return [r for r in inclusions.get("repositories", []) if r.lower() not in listed]


def run(cmd, **kw):
    subprocess.run(cmd, check=True, **kw)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--assessed", default=dt.date.today().isoformat(),
                    help="assessment date recorded on newly listed repositories")
    args = ap.parse_args()

    before_text = open(SKILLS, encoding="utf-8").read()
    data = json.loads(before_text)
    inclusions = json.load(open(INCLUSIONS))
    todo = pending(data, inclusions)
    if not todo:
        print("No accepted repositories are waiting for a listing.")
        return
    print("Accepted repositories waiting for a listing:", ", ".join(todo))
    if args.dry_run:
        return

    with tempfile.TemporaryDirectory() as tmp:
        selected = os.path.join(tmp, "selected")
        os.makedirs(selected)
        cloned = []
        for repo in todo:
            dest = os.path.join(selected, repo.replace("/", "__"))
            try:
                run(["git", "clone", "--quiet", "--depth", "1", f"https://github.com/{repo}.git", dest],
                    env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
                cloned.append(repo)
            except subprocess.CalledProcessError:
                print(f"skipped {repo}: clone failed", file=sys.stderr)
        if not cloned:
            print("Nothing could be cloned; catalog unchanged.")
            return

        candidates = os.path.join(tmp, "candidates.json")
        json.dump([{"repo": r, "lists": ["inclusion"]} for r in cloned], open(candidates, "w"))
        raw = os.path.join(tmp, "raw.json")
        run([sys.executable, "-I", os.path.join(HERE, "parse_skills.py"), selected, candidates, raw])

        # Only citations that belong to the repositories being ingested are
        # rechecked, so receipts verified for the rest of the catalog after its
        # snapshot date do not block this run.
        scoped = dict(inclusions)
        wanted = {r.lower() for r in cloned}
        scoped["citations"] = {k: v for k, v in inclusions.get("citations", {}).items() if k.lower() in wanted}
        scoped_path = os.path.join(tmp, "inclusions.json")
        json.dump(scoped, open(scoped_path, "w"), ensure_ascii=False)
        out = os.path.join(tmp, "out.json")
        run([sys.executable, "-I", os.path.join(HERE, "curate.py"), "--raw", raw, "--labels", LABELS,
             "--inclusions", scoped_path, "--out", out],
            env={**os.environ, "SUEDE_DIRECTORY_DATE": data["generated"]})
        new = json.load(open(out))

    added_repos = {k: v for k, v in new["repos"].items() if k.lower() in wanted}
    added = [s for s in new["skills"] if s["repo"].lower() in wanted]
    if not added:
        print("The curator admitted no skills from the waiting repositories; catalog unchanged.")
        return
    for meta in added_repos.values():
        meta["assessment_date"] = args.assessed
    existing_before = records_digest(data, added_repos)
    unchanged_skills, unchanged_repos = len(data["skills"]), len(data["repos"])
    data["repos"].update(added_repos)
    data["skills"].extend(added)
    after_text = dataset_text(data)
    with open(SKILLS, "w", encoding="utf-8") as f:
        f.write(after_text)
    # The receipt chains this run to the previous dataset, proves every
    # existing record is unchanged and names what was added.
    receipt = {
        "assessment_date": args.assessed,
        "ingested": args.assessed,
        "method": "scripts/directory/ingest-accepted.py: unchanged parser and curator, scoped to the listed repositories, at the existing snapshot date",
        "snapshot_date": data["generated"],
        "unchanged_existing_skills": unchanged_skills,
        "unchanged_existing_repositories": unchanged_repos,
        "existing_before_sha256": existing_before,
        "existing_after_sha256": records_digest(data, added_repos),
        "existing_digest_method": "sha256 of sorted-key compact JSON of {repos, skills} without the added repositories",
        "dataset_before_sha256": hashlib.sha256(before_text.encode("utf-8")).hexdigest(),
        "dataset_after_sha256": hashlib.sha256(after_text.encode("utf-8")).hexdigest(),
        "source_revisions": {k: v["commit_sha"] for k, v in sorted(added_repos.items())},
        "added_repositories": sorted(added_repos),
        "added_skills": [f"{s['repo']}/{s['slug']}" for s in added],
    }
    path = receipt_path(args.assessed)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(receipt, indent=1, ensure_ascii=False) + "\n")
    grades = {}
    for s in added:
        grades[s["grade"]] = grades.get(s["grade"], 0) + 1
    print(f"Listed {len(added)} skills from {len(added_repos)} repositories:",
          ", ".join(f"{n} {g}" for g, n in sorted(grades.items())))
    waiting = [r for r in todo if r.lower() not in {k.lower() for k in added_repos}]
    if waiting:
        print("Still waiting (curator admitted nothing):", ", ".join(waiting))


if __name__ == "__main__":
    main()
