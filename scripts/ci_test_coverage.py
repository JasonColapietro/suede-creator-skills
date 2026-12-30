"""Trace this pack's CI test entry points without executing workflow commands."""
from collections import defaultdict
from fnmatch import fnmatchcase
import json
from pathlib import Path
import re
import shlex

# Local ESM imports used by the test hosts, including browser helpers.
IMPORT = re.compile(
    r"""^\s*(?:await\s+)?import\s*(?:\(\s*|[^;'"]*?\bfrom\s*)?['"]\./([\w.-]+\.mjs)['"]""",
    re.MULTILINE,
)


def runners(commands, scripts, stack=()):
    """Expand the simple npm command chains in skill-pack-ci.yml and package.json."""
    for command in commands:
        for part in re.split(r"&&|;|\n", command.replace("\\\n", " ")):
            if not re.match(r"\s*(?:npm|node|python3?)\s", part):
                continue
            args = shlex.split(part, comments=True)
            if args[0] != "npm":
                yield args
                continue
            if args[1] == "test":
                name = "test"
            elif args[1] in ("run", "run-script"):
                name = args[2]
            else:
                continue  # npm ci installs dependencies
            if name in stack:
                raise ValueError(f"Recursive npm script {name}")
            yield from runners([scripts[name]], scripts, (*stack, name))


def coverage(folder, commands, scripts):
    files = {p.name for p in folder.glob("test_*") if p.suffix in (".mjs", ".py") and p.is_file()}
    owners = defaultdict(list)

    def trace(name, root, seen):
        if name in seen or not (folder / name).is_file():
            return
        seen.add(name)
        if name in files:
            owners[name].append(root)
        for child in IMPORT.findall((folder / name).read_text(encoding="utf-8")):
            trace(child, root, seen)

    for args in runners(commands, scripts):
        if args[0] == "node":
            for arg in args[1:]:
                if not arg.startswith("tests/") or not arg.endswith(".mjs"):
                    continue
                # Each entry runs in its own process with its own import cache.
                pattern = arg.removeprefix("tests/")
                for name in sorted(files):
                    if fnmatchcase(name, pattern):
                        trace(name, name, set())
            continue

        if args[1:4] == ["-m", "unittest", "discover"]:
            if "-s" in args and args[args.index("-s") + 1] != "tests":
                continue
            pattern = args[args.index("-p") + 1] if "-p" in args else "test*.py"
            for name in files:
                if name.endswith(".py") and fnmatchcase(name, pattern):
                    owners[name].append("discover " + pattern)
        else:
            targets = args[3:] if args[1:3] == ["-m", "unittest"] else args[1:]
            targets = [arg for arg in targets if not arg.startswith("-")]
            # A smoke run naming a single method is not a second full-file run.
            if len(targets) == 1 and targets[0].startswith("tests/") and targets[0].endswith(".py"):
                owners[Path(targets[0]).name].append(targets[0])

    return {name: owners[name] for name in sorted(files) if len(owners[name]) != 1}


def main():
    import yaml

    root = Path(__file__).resolve().parents[1]
    workflow = yaml.safe_load((root / ".github/workflows/skill-pack-ci.yml").read_text())
    scripts = json.loads((root / "package.json").read_text())["scripts"]
    commands = [step["run"] for job in workflow["jobs"].values() for step in job["steps"] if "run" in step]
    issues = coverage(root / "tests", commands, scripts)
    for name, paths in issues.items():
        reason = "runs via " + ", ".join(paths) if paths else "has no CI runner"
        print(f"::warning file=tests/{name}::{name} {reason}. See tests/README.md.")
    print(f"CI test coverage found {len(issues)} files with missing or duplicate runners.")


if __name__ == "__main__":
    main()
