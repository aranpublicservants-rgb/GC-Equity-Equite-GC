#!/usr/bin/env python3

import json
import os
import subprocess
import sys
from pathlib import Path


REPOSITORY = os.environ.get("GITHUB_REPOSITORY")
APPLY = "--apply" in sys.argv

ALLOWED_TITLES = {
    "Synchronize generated source catalogue and hosted checksums": {
        "data/checksums.sha256",
        "data/register-gap-triage.json",
    },
    "Refresh public page search index": {
        "assets/local-search-pages.json",
        "data/checksums.sha256",
    },
}


def gh(*args):
    return subprocess.run(
        ["gh", *args],
        check=True,
        capture_output=True,
        text=True,
        env=os.environ,
    ).stdout.strip()


def main():
    if not REPOSITORY:
        raise SystemExit("GITHUB_REPOSITORY is required")

    pulls_data = json.loads(gh(
        "api",
        "--slurp",
        "--paginate",
        f"repos/{REPOSITORY}/pulls?state=open&base=main&per_page=100",
    ))
    pulls = [pull for page in pulls_data for pull in page]

    eligible = []
    blocked = []

    for pull in pulls:
        number = pull["number"]
        title = pull["title"]
        allowed_paths = ALLOWED_TITLES.get(title)
        if pull["draft"] or not allowed_paths:
            continue

        if pull["mergeable"] is not True or pull["mergeable_state"] != "clean":
            blocked.append((number, "not mergeable"))
            continue

        head = pull["head"]
        if head["repo"] is None or head["repo"]["full_name"] != REPOSITORY:
            blocked.append((number, "cross-repository head"))
            continue
        if not head["ref"].startswith("automation/"):
            blocked.append((number, "not an automation branch"))
            continue

        author = pull["user"]["login"] if pull["user"] else ""
        if author not in {"github-actions", "github-actions[bot]"}:
            blocked.append((number, "not a GitHub Actions candidate"))
            continue

        files = json.loads(gh(
            "api",
            f"repos/{REPOSITORY}/pulls/{number}/files?per_page=100",
        ))
        paths = {item["filename"] for item in files}
        if not paths or not paths.issubset(allowed_paths):
            blocked.append((number, "unexpected file scope"))
            continue

        required = subprocess.run(
            ["gh", "pr", "checks", str(number), "--repo", REPOSITORY, "--required"],
            capture_output=True,
            text=True,
            env=os.environ,
        )
        if required.returncode != 0:
            blocked.append((number, "required checks pending or failed"))
            continue

        eligible.append(number)
        if APPLY:
            subprocess.run(
                [
                    "gh",
                    "pr",
                    "merge",
                    str(number),
                    "--repo",
                    REPOSITORY,
                    "--squash",
                    "--delete-branch",
                ],
                check=True,
                env=os.environ,
            )

    mode = "Applied" if APPLY else "Checked"
    print(f"{mode}: {len(eligible)} eligible release(s): {eligible}")
    if blocked:
        print("Blocked: " + "; ".join(f"#{number} ({reason})" for number, reason in blocked))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
