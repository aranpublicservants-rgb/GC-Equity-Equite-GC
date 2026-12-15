#!/usr/bin/env bash
# Only trusted repository workflows call this script after creating a candidate commit.
# GITHUB_TOKEN may suppress PR-triggered Actions: explicitly test the exact candidate here.
set -euo pipefail
: "${GH_TOKEN:?GitHub workflow token required}"
: "${GITHUB_REPOSITORY:?Repository required}"
: "${GITHUB_RUN_ID:?Run ID required}"
: "${GITHUB_RUN_ATTEMPT:?Run attempt required}"
kind="${1:?Automation kind required}"
[[ "$kind" =~ ^[a-z0-9-]+$ ]] || exit 2
shift
candidate="$(git rev-parse HEAD)"
base="$(git rev-parse HEAD^)"
branch="automation/$kind-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
title="$(git log -1 --format=%s)"
git fetch origin main
# A concurrent release is not grounds to silently rebase generated files.
if [[ "$(git rev-parse origin/main)" != "$base" ]]; then
  echo 'Main moved during generation; regenerate from current main instead.' >&2
  exit 1
fi
# Full derived-index generators need not open a PR for failed candidates.
# Other workflows can contain distinct source changes; retain their review history.
generated_only=false
case "$kind" in source-checksums|page-search|neural-search|findings) generated_only=true ;; esac
pr=''
open_candidate() {
  git push origin "HEAD:refs/heads/$branch"
  pr="$(gh pr create --repo "$GITHUB_REPOSITORY" --base main --head "$branch" --title "$title" --body "Automated candidate $candidate. Exact-candidate validation: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID. No direct main push; failed or stale candidates must not merge.")"
}
if ! "$generated_only"; then open_candidate; fi
work="$(mktemp -d)"
cleanup(){ git worktree remove --force "$work" >/dev/null 2>&1 || true; rmdir "$work" 2>/dev/null || true; }
trap cleanup EXIT
git worktree add --detach "$work" "$candidate"
(
  cd "$work"
  python3 scripts/check-site.py
  python3 scripts/check-dedicated-departments.py
  if (( $# )); then
    npm install --no-save --no-package-lock playwright axe-core
    npx playwright install --with-deps chromium
    for test in "$@"; do node "$test"; done
  fi
)
git fetch origin main
if [[ "$(git rev-parse origin/main)" != "$base" ]]; then
  echo "Main changed during validation; regenerate from current main. Existing PR: ${pr:-none}." >&2
  exit 1
fi
if "$generated_only"; then open_candidate; fi
gh pr comment "$pr" --repo "$GITHUB_REPOSITORY" --body "Exact candidate $candidate passed the validation steps in the linked workflow. Merge only if the base is still $base."
if "$generated_only"; then
  # Retire only generated, single-commit, same-kind bot PRs after a replacement
  # passes exact-candidate validation. Keep branches and history.
  # REST pagination avoids the GraphQL node limit from requesting commits and
  # authors for up to 1,000 pull requests. Query commit details only for matches.
  # Never retire a newer candidate that opened concurrently.
  new_number="${pr##*/}"
  [[ "$new_number" =~ ^[0-9]+$ ]] || exit 1
  matching="$(gh api --paginate "repos/$GITHUB_REPOSITORY/pulls?state=open&base=main&per_page=100" |
    jq -sr --arg prefix "automation/$kind-" --arg title "$title" --arg repo "$GITHUB_REPOSITORY" --argjson newest "$new_number" '
      add[] | select(.number < $newest and .title == $title)
      | select(.head.ref | startswith($prefix))
      | select(.head.repo.full_name == $repo)
      | select(.user.login == "app/github-actions" or .user.login == "github-actions[bot]" or .user.login == "github-actions")
      | [.number,.head.ref,.head.sha] | @tsv')"
  while IFS=$(printf '\t') read -r number old_branch old_sha; do
    [[ -n "$number" ]] || continue
    commits="$(gh api "repos/$GITHUB_REPOSITORY/pulls/$number/commits?per_page=2")" || continue
    jq -e --arg sha "$old_sha" --arg title "$title" '
      length == 1 and .[0].sha == $sha and (.[0].commit.message | split("\n")[0]) == $title
    ' <<< "$commits" >/dev/null || continue
    git fetch origin "refs/heads/$old_branch" || continue
    [[ "$(git rev-parse FETCH_HEAD)" == "$old_sha" ]] || continue
    old_paths="$(git diff-tree --no-commit-id --name-only -r "$old_sha")"
    [[ -n "$old_paths" ]] || continue
    safe=true
    while IFS= read -r path; do
      case "$kind:$path" in
        findings:assets/department-key-findings.json|findings:assets/department-key-findings/*|findings:data/checksums.sha256|page-search:assets/local-search-pages.json|page-search:data/checksums.sha256|neural-search:assets/semantic-vectors.json|neural-search:data/checksums.sha256|source-checksums:assets/assistant-catalogue.json|source-checksums:assets/assistant-catalogue.json.gz|source-checksums:data/checksums.sha256|source-checksums:data/source-register-status.json|source-checksums:data-coverage.html|source-checksums:register-copies.html|source-checksums:data/register-gap-triage.json|source-checksums:docs/register-gap-triage.md) ;;
        *) safe=false ;;
      esac
    done <<< "$old_paths"
    if "$safe"; then
      # Retiring a superseded generated candidate does not depend on where main
      # points: the replacement above has already passed exact-candidate
      # validation and only ever rewrites the same derived files. Requiring the
      # old base here meant retirement was skipped whenever main advanced
      # between generation and merge, which let the queue grow without bound.
      current="$(gh api "repos/$GITHUB_REPOSITORY/pulls/$number" --jq '.head.sha + " " + .state')" || continue
      [[ "$current" == "$old_sha open" ]] || continue
      gh pr close "$number" --repo "$GITHUB_REPOSITORY" --comment "Superseded by freshly regenerated and validated $pr (candidate $candidate). Branch and history retained; no source data deleted." || echo "Could not retire PR $number; leaving it open for manual review." >&2
    fi
  done <<< "$matching"
fi
# No --admin and no direct push fallback. Repository protections are respected.
# Without enforced up-to-date required checks, a concurrent main update can race an immediate merge.
# Leave the tested candidate open for normal verified merging instead of bypassing that protection.
gh pr view "$pr" --repo "$GITHUB_REPOSITORY" --json url,headRefOid,baseRefOid,mergeStateStatus
echo "Candidate tested; use the standard verified pull-request merge process."

