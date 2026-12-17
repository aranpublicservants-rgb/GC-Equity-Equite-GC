#!/usr/bin/env python3

import json
import os
import subprocess
import sys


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


def api(path):
    return json.loads(gh("api", f"repos/{REPOSITORY}/{path}"))


def strict_required_contexts(protection):
    """An empty or non-strict protection configuration is not a release gate."""
    required = protection.get("required_status_checks") or {}
    contexts = set(required.get("contexts") or [])
    contexts.update(c["context"] for c in (required.get("checks") or []) if c.get("context"))
    if (required.get("strict") is not True
            or (protection.get("enforce_admins") or {}).get("enabled") is not True
            or not {"validate", "browser-smoke", "preflight"}.issubset(contexts)):
        return set()
    return contexts


def candidate_is_current(pull, commit, main_sha):
    return (pull["state"] == "open"
            and pull["base"]["ref"] == "main"
            and pull["base"]["sha"] == main_sha
            and commit["sha"] == pull["head"]["sha"]
            and [parent["sha"] for parent in commit["parents"]] == [main_sha])


def checks_pass(required, all_checks, required_checks):
    if not required or not all_checks or not required_checks:
        return False
    if any(check.get("bucket") not in {"pass", "skipping"} for check in all_checks):
        return False
    if any(check.get("bucket") != "pass" for check in required_checks):
        return False
    return required.issubset({check["name"] for check in required_checks})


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
    try:
        required_contexts = strict_required_contexts(api("branches/main/protection"))
    except (subprocess.CalledProcessError, ValueError, KeyError, TypeError):
        required_contexts = set()
    if not required_contexts:
        print("Automatic release disabled: strict enforced core checks are absent or cannot be verified. Reporting only.")

    for listed in sorted(pulls, key=lambda p: p["number"], reverse=True):
        number = listed["number"]
        if listed["draft"] or listed["title"] not in ALLOWED_TITLES:
            continue
        pull = api(f"pulls/{number}")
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

        main_sha = api("branches/main")["commit"]["sha"]
        commit = api(f"git/commits/{head['sha']}")
        if not candidate_is_current(pull, commit, main_sha):
            blocked.append((number, "stale or not a single commit directly on main"))
            continue
        files = [item for page in json.loads(gh(
            "api", "--slurp", "--paginate",
            f"repos/{REPOSITORY}/pulls/{number}/files?per_page=100",
        )) for item in page]
        paths = {item["filename"] for item in files}
        if not paths or len(files) != pull["changed_files"] or not paths.issubset(allowed_paths) or any(item["status"] not in {"added", "modified"} for item in files):
            blocked.append((number, "unexpected file scope"))
            continue

        if not required_contexts:
            blocked.append((number, "strict enforced core checks not verified"))
            continue
        try:
            all_checks = json.loads(gh("pr", "checks", str(number), "--repo", REPOSITORY, "--json", "name,bucket"))
            required_checks = json.loads(gh("pr", "checks", str(number), "--repo", REPOSITORY, "--required", "--json", "name,bucket"))
        except (subprocess.CalledProcessError, ValueError):
            blocked.append((number, "checks unavailable, pending or failed"))
            continue
        if not checks_pass(required_contexts, all_checks, required_checks):
            blocked.append((number, "missing, failed, pending or skipped required checks"))
            continue

        # Recheck both refs and enforcement immediately before attempting a merge.
        current = api(f"pulls/{number}")
        if (current["head"]["sha"] != head["sha"]
                or not candidate_is_current(current, commit, api("branches/main")["commit"]["sha"])
                or current["draft"] or current["mergeable_state"] != "clean"):
            blocked.append((number, "candidate or main changed during verification"))
            continue
        if APPLY:
            try:
                if strict_required_contexts(api("branches/main/protection")) != required_contexts:
                    blocked.append((number, "branch protection changed during verification"))
                    continue
                gh("pr", "merge", str(number), "--repo", REPOSITORY,
                   "--squash", "--match-head-commit", head["sha"])
            except (subprocess.CalledProcessError, ValueError, KeyError, TypeError):
                blocked.append((number, "merge refused or protection unavailable"))
                continue
            eligible.append(number)
            # After a merge, other generated candidates must be regenerated and retested.
            break
        eligible.append(number)

    mode = "Applied" if APPLY else "Checked"
    print(f"{mode}: {len(eligible)} eligible release(s): {eligible}")
    if blocked:
        print("Blocked: " + "; ".join(f"#{number} ({reason})" for number, reason in blocked))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
