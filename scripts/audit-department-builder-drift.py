#!/usr/bin/env python3
"""Compare department builder output in a disposable Git worktree, never the current checkout.
Requires a Git checkout with the inputs already present. Does not stage or publish anything.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def git(*args, cwd=ROOT):
    return subprocess.check_output(['git', *args], cwd=cwd, text=True)
def main():
    with tempfile.TemporaryDirectory(prefix='gc-department-builder-') as tmp:
        work = Path(tmp) / 'checkout'
        git('worktree', 'add', '--detach', str(work), 'HEAD')
        try:
            registry = json.loads((work/'assets/department-pages.json').read_text())
            before = {o['path']+'index.html': o for o in registry['organizations']}
            result = subprocess.run([sys.executable, str(work/'scripts/build-department-pages.py'), '--allow-profile-rewrite'], cwd=work, text=True, capture_output=True)
            changed = git('diff', '--name-only', 'HEAD', cwd=work).splitlines()
            untracked = git('ls-files', '--others', '--exclude-standard', cwd=work).splitlines()
            report = {'base':git('rev-parse','HEAD',cwd=work).strip(),
                      'builder_exit':result.returncode,
                      'builder_stdout':result.stdout[-4000:],
                      'builder_stderr':result.stderr[-4000:],
                      'registered_routes':len(before),
                      'changed_registered_profiles':[p for p in changed if p in before],
                      'changed_other_files':[p for p in changed if p not in before],
                      'untracked_files':untracked,
                      'scope':'Isolated output drift only. Differences are not automatically defects and must not be applied without review.'}
            print(json.dumps(report,ensure_ascii=False,indent=2))
            return result.returncode
        finally:
            git('worktree','remove','--force',str(work))
if __name__=='__main__':
    sys.exit(main())
