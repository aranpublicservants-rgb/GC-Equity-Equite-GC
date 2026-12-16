"""Syntax-only PR preflight checks. Never execute changed source files."""
import json
from pathlib import Path
import subprocess


def reject_non_json(value):
    raise ValueError(f"non-JSON numeric constant: {value}")


def check_file(root: Path, relative: str) -> bool:
    root = root.resolve()
    path = root / relative
    ext = path.suffix.lower()
    if ext not in {".js", ".cjs", ".mjs", ".json", ".py", ".sh", ".bash"}:
        return False
    if path.is_symlink() or not path.resolve().is_relative_to(root) or not path.is_file():
        raise SystemExit(f"Expected a tracked regular file: {relative!r}")
    try:
        if ext == ".json":
            json.loads(path.read_text(encoding="utf-8"), parse_constant=reject_non_json)
        elif ext == ".py":
            # Compile bytes to honor encoding declarations and catch invalid scope,
            # but do not import, execute or write bytecode for the changed file.
            compile(path.read_bytes(), relative, "exec", dont_inherit=True)
        elif ext in {".sh", ".bash"}:
            subprocess.run(["bash", "-n", "--", str(path)], check=True)
        else:
            subprocess.run(["node", "--check", "--", str(path)], check=True)
    except (UnicodeError, ValueError, SyntaxError, subprocess.CalledProcessError) as exc:
        raise SystemExit(f"Invalid {ext} syntax in {relative!r}: {exc}") from exc
    return True
