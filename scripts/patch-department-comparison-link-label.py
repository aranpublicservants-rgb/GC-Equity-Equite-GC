#!/usr/bin/env python3
"""Relabel the department header link that opens the organization's comparison tables.

The link is not a back link (it opens the comparison view of the main page, not the previous page),
so "Back to ..." is replaced by a plain name for the destination. Only anchors whose address contains
view=table are touched; hrefs, other text and everything else on the page are unchanged.
Idempotent. Usage: patch-department-comparison-link-label.py [--check]
--check changes nothing and exits 1 if any page still holds an old label.
Does not run scripts/build-department-pages.py.
"""
import glob, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
LABELS = {
    "en": ("Back to this organization’s comparison tables", "Back to the organization view", "Back to the ISC organization view"),
    "fr": ("Retour aux tableaux comparatifs de cet organisme", "Retour à la vue de l’organisme", "Retour à la vue de SAC"),
}
NEW = {"en": "Comparison tables for this organization", "fr": "Tableaux comparatifs de cet organisme"}
check = "--check" in sys.argv
pending = changed = 0
for f in sorted(glob.glob(str(ROOT / "*/index.html"))):
    p = pathlib.Path(f); s = p.read_text(encoding="utf-8"); new = s
    for lang, olds in LABELS.items():
        for old in olds:
            pat = re.compile(r'(<a href="[^"]*view=table&amp;lang=' + lang + r'">)' + re.escape(old) + r'(</a>)')
            new = pat.sub(lambda m: m.group(1) + NEW[lang] + m.group(2), new)
    if new != s:
        pending += 1
        if not check:
            p.write_text(new, encoding="utf-8"); changed += 1
print(f"{'pending' if check else 'changed'}: {pending if check else changed} pages")
sys.exit(1 if check and pending else 0)
