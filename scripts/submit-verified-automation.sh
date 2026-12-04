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
git push origin "HEAD:refs/heads/$branch"
pr="$(gh pr create --repo "$GITHUB_REPOSITORY" --base main --head "$branch" --title "$title" --body "Automated candidate $candidate. Exact-candidate validation: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID. No direct main push; failed or stale candidates must not merge.")"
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
  echo "Main changed during validation; leaving $pr open for reconciliation." >&2
  exit 1
fi
gh pr comment "$pr" --repo "$GITHUB_REPOSITORY" --body "Exact candidate $candidate passed the validation steps in the linked workflow. Merge only if the base is still $base."
# No --admin and no direct push fallback. Repository protections are respected.
# Without enforced up-to-date required checks, a concurrent main update can race an immediate merge.
# Leave the tested candidate open for normal verified merging instead of bypassing that protection.
gh pr view "$pr" --repo "$GITHUB_REPOSITORY" --json url,headRefOid,baseRefOid,mergeStateStatus
echo "Candidate tested; use the standard verified pull-request merge process."

