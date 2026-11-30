#!/usr/bin/env python3
"""Add a short "why a section may be missing" key to the Evidence gaps section of department profiles.

Patches the committed pages directly (scripts/build-department-pages.py is stale against them, see
MAINTAINING.md).  Idempotent: pages that already hold the key (class dp-gap-key) are left alone.
Pages whose Evidence gaps section does not open with a plain paragraph (canada-border-services-agency,
correctional-service-canada, cra, esdc: hand-written gap checks) are deliberately left alone.
Run after any regeneration of the profile pages.  Usage: patch-department-evidence-gap-key.py [--check]
--check changes nothing and exits 1 if any page still needs the key.
"""
import glob, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
KEYS = {
    'id="missing"': ('<p class="dp-gap-key"><strong>Why a section or value may be missing.</strong> '
        '<em>Not published:</em> the organization or Treasury Board has not released it. '
        '<em>Suppressed:</em> published, but withheld to protect small numbers; shown as “Not published” and never as zero. '
        '<em>Not covered:</em> the organization is outside that survey or reporting framework. '
        '<em>Not yet added:</em> a published source may exist but is not on this site yet. '
        'This page cannot always tell which one applies, so a gap is a reason to check the original source, not a finding about the organization.</p>'),
    'id="lacunes"': ('<p class="dp-gap-key"><strong>Pourquoi une section ou une valeur peut manquer.</strong> '
        '<em>Non publiée :</em> l’organisation ou le Secrétariat du Conseil du Trésor ne l’a pas diffusée. '
        '<em>Supprimée :</em> publiée, mais retenue pour protéger les petits nombres; affichée « Non publié » et jamais comme zéro. '
        '<em>Non couverte :</em> l’organisation ne fait pas partie de ce sondage ou de ce cadre de déclaration. '
        '<em>Pas encore ajoutée :</em> une source publiée peut exister, mais elle n’est pas encore sur ce site. '
        'Cette page ne peut pas toujours déterminer laquelle s’applique; une lacune est donc une raison de consulter la source originale, et non une conclusion sur l’organisation.</p>'),
}
H2 = {'id="missing"': '<h2 id="missing">Evidence gaps</h2>', 'id="lacunes"': '<h2 id="lacunes">Lacunes dans les données</h2>'}
check = "--check" in sys.argv
changed = pending = 0
for f in sorted(glob.glob(str(ROOT / "*/index.html"))):
    p = pathlib.Path(f); s = p.read_text(encoding="utf-8"); new = s
    for k, key in KEYS.items():
        h = H2[k]
        if h not in new: continue
        i = new.index(h) + len(h)
        end = new.index("</p>", i) + 4
        if new[i:end].startswith("<p>") and "dp-gap-key" not in new[end:end + 40]:
            new = new[:end] + key + new[end:]
    if new != s:
        pending += 1
        if not check: p.write_text(new, encoding="utf-8"); changed += 1
print(f"{'would change' if check else 'changed'} {pending if check else changed} pages")
sys.exit(1 if (check and pending) else 0)
