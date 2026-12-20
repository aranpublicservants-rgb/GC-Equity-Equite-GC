#!/usr/bin/env python3
"""Compare the legacy department-builder audit on a pull request with the same
audit on its base commit, so existing differences are reported but only
problems introduced by the pull request fail.

Runs scripts/audit-department-builder-drift.py twice: once in a detached
worktree of the base commit and once in this checkout. Neither run changes a
published page. Fails when the pull request:
  * makes the builder guard or the builder fail in a new way, or
  * adds losses (sections, ids, scripts, controls, links, embedded keys) to
    department pages that the pull request does not edit.
Losses on pages the pull request edits are listed for review and do not fail:
editing a page by hand always moves it further from the frozen builder.
"""
import argparse, json, os, re, subprocess, sys, tempfile
from pathlib import Path

R = Path(__file__).resolve().parents[1]
AUDIT = 'scripts/audit-department-builder-drift.py'
KEYS = ('removed_sections', 'lost_ids', 'lost_scripts', 'lost_controls',
        'lost_links_after_reviewed_redirects', 'changed_embedded_keys')


def git(*args, cwd=R):
    return subprocess.check_output(['git', *args], cwd=cwd, text=True)


def run_audit(checkout, output, *, baseline=None):
    with tempfile.TemporaryDirectory(prefix='gce-drift-report-') as tmp:
        fresh = Path(tmp) / 'report.json'
        command = [sys.executable, str(R / AUDIT), '--output', str(fresh)]
        if baseline is not None:
            command += ['--baseline-checkout', str(checkout), '--baseline-commit', baseline]
        p = subprocess.run(command, cwd=checkout, text=True, capture_output=True)
        report = None
        if fresh.is_file():
            data = fresh.read_bytes()
            report = json.loads(data)
            output.write_bytes(data)
        return p, report


def signature(proc, report):
    """Where the run stopped: guard refusal, builder error line, or success."""
    if report is None:
        tail = (proc.stderr or proc.stdout).strip().splitlines()
        return 'audit stopped before a report: ' + (tail[-1] if tail else f'exit {proc.returncode}')
    b = report.get('builder') or {}
    if b.get('exit', 0) == 0:
        return 'builder ok'
    lines = [l for l in (b.get('stderr') or '').splitlines() if l.strip() and not l.startswith((' ', 'Traceback'))]
    # Keep the first error line (the root cause), drop paths that differ between checkouts.
    first = next((l for l in lines if re.match(r'^\w*(Error|Exception)\b', l)), lines[-1] if lines else '')
    return 'builder error: ' + re.sub(r'/tmp/[^\s\'"]+', '<tmp>', first)


def losses(report):
    out = {}
    for p in (report or {}).get('profiles', []):
        items = set()
        for k in KEYS:
            v = p.get(k) or {}
            items |= {(k, str(x)) for x in (v.keys() if isinstance(v, dict) else v)}
        out[p['path']] = items
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True, help='base commit SHA of the pull request')
    ap.add_argument('--output-dir', required=True)
    a = ap.parse_args()
    if not re.fullmatch(r'[0-9a-f]{40}', a.base):
        raise SystemExit('--base must be a full commit SHA.')
    out = Path(a.output_dir).resolve()
    if out.is_relative_to(R):
        raise SystemExit('Choose an output directory outside the repository.')
    out.mkdir(parents=True, exist_ok=True)
    touched = set(git('diff', '--name-only', a.base, 'HEAD').split())

    with tempfile.TemporaryDirectory(prefix='gce-drift-base-') as tmp:
        wt = Path(tmp) / 'base'
        git('worktree', 'add', '--detach', str(wt), a.base)
        try:
            bproc, base = run_audit(wt, out / 'base.json', baseline=a.base)
        finally:
            git('worktree', 'remove', '--force', str(wt))
    hproc, head = run_audit(R, out / 'head.json')

    bsig, hsig = signature(bproc, base), signature(hproc, head)
    if base is None or base.get('baseline') != a.base:
        raise SystemExit(f'Cannot compare builder drift without a fresh report for the pinned base: {bsig}')
    if head is None or head.get('baseline') != git('rev-parse', 'HEAD').strip():
        raise SystemExit(f'Cannot compare builder drift without a fresh report for this checkout: {hsig}')
    failures, notes = [], []
    if base.get('normalized_legacy_nrc_boundary'):
        notes.append('The pinned base audit used only the reviewed NRC extractor correction in its disposable candidate.')
    if hsig != 'builder ok' and hsig != bsig:
        failures.append(f'New builder or guard failure. Base: {bsig}. This pull request: {hsig}.')
    elif hsig != 'builder ok':
        notes.append(f'Existing builder failure, unchanged from the base commit: {hsig}')

    bl, hl = losses(base), losses(head)
    added_untouched, added_touched = {}, {}
    for path, items in hl.items():
        new = sorted(items - bl.get(path, set()))
        if new:
            (added_touched if path in touched else added_untouched)[path] = new
    if added_untouched:
        failures.append(f'Differences added on {len(added_untouched)} department page(s) this pull request does not edit.')

    def summary(report):
        return (report or {}).get('summary', {}).get('changed_profiles')
    lines = ['## Department builder drift: base compared with this pull request', '',
             f'- Profiles that differ from the builder: base {summary(base)}, this pull request {summary(head)}',
             f'- Base: {bsig}', f'- This pull request: {hsig}', '']
    lines += [f'- {n}' for n in notes]
    if added_untouched:
        lines += ['', '### Added on pages this pull request does not edit (fails)']
        lines += [f'- `{p}`: ' + ', '.join(f'{k} {v}' for k, v in items[:12]) for p, items in sorted(added_untouched.items())]
    if added_touched:
        lines += ['', '### Added on pages this pull request edits (review, does not fail)']
        lines += [f'- `{p}`: ' + ', '.join(f'{k} {v}' for k, v in items[:12]) for p, items in sorted(added_touched.items())]
    lines += ['', '### Result', *(f'- FAIL: {f}' for f in failures)] if failures else ['', '### Result', '- No new builder failure and no new differences on pages this pull request does not edit.']
    text = '\n'.join(lines) + '\n'
    (out / 'summary.md').write_text(text, encoding='utf-8')
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write(text)
    print(text)
    if git('status', '--porcelain').strip():
        raise SystemExit('The checkout changed during the comparison.')
    if failures:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
