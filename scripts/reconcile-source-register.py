#!/usr/bin/env python3
"""Reconcile the 538-entry public source register against the current repository.

Reads data/public-source-register-2026-11-24.json (left unchanged) and the
2026-11-25 metadata reconciliation, then checks the current repository tree.
Writes data/source-register-status.json with one record per register entry and
seven separate statuses:

  verified      how the copy was confirmed: sha256 (or of the decompressed original),
                partition-manifest-hash, or exact-size (same byte count as the
                register, used only when one hosted file has that size).
                Repository bytes (or the decompressed original of a .gz copy)
                match a recorded SHA-256 (or, for files kept on
                the pses-data branch, the partition manifest hash matches the
                large-source inventory hash)
  hosted        a repository copy exists (main tree or pses-data branch)
  downloadable  a hosted copy is linked from a visitor page or catalogue
  searchable    the source is listed in the data assistant catalogue
  departmental  the source or its hosted copy is cited on an organization page
  analysis      the source or its hosted copy is used by a build or analysis file
  excluded      the register marks it out of scope, nonexistent, blocked or
                not approved

Matching is by publisher URL, resource UUID, file name and repository path.
A missing match is recorded as "no evidence found", not as proof of absence.

Usage: python3 scripts/reconcile-source-register.py [--check]
"""
import gzip, hashlib, json, re, sys
from pathlib import Path
from functools import lru_cache
from urllib.parse import unquote
from source_register_drift import summarize_drift

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/source-register-status.json'
REGISTER = ROOT / 'data/public-source-register-2026-11-24.json'
PRIOR = ROOT / 'docs/source-reconciliation-2026-11-25.json'
EXCLUDED_STATUS = {'out-of-scope', 'nonexistent', 'blocked'}
UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
SKIP_DIRS = {'.git', 'node_modules'}
SELF = {OUT.name, REGISTER.name, PRIOR.name, 'source-reconciliation-2026-11-24.json', 'source-register-overrides-2026-11-27.json', 'data-coverage.html'}


# Entries excluded by standing site content rules, in addition to the register's own statuses.
RULE_EXCLUDED = {
    'GC-0460': 'site content rule: no vaccination data',
    'GC-0515': 'site content rule: no personnel spending tables',
}
# Reviewed "used in analysis" decisions (data/register-analysis-review-*.json). Text matching credits an entry whenever
# its dataset page is linked; these entries were checked by reading the code.
# Restored originals kept as per-organization partitions (assets/restored-datasets.json) and the result of the publisher
# check (docs/project-inventory/restored-publisher-copies.json): an entry whose source is that resource is hosted as the
# partitions, and verified when the check found the same bytes and the same rows.
_rest = ROOT / 'assets/restored-datasets.json'
_chk = ROOT / 'docs/project-inventory/restored-publisher-copies.json'
RESTORED = {}
_checks = json.loads(_chk.read_text(encoding='utf-8'))['files'] if _chk.exists() else {}
for _f in (json.loads(_rest.read_text(encoding='utf-8'))['files'] if _rest.exists() else []):
    _m = re.search(r'/resource/([0-9a-f-]{36})', _f.get('publisherUrl') or '')
    if _m and _f.get('partitions'):
        RESTORED[_m.group(1)] = {'paths': sorted(p['path'] for p in _f['partitions'].values()),
                                 'match': _checks.get(_f['originalName'], {}).get('status') == 'match'}
ANALYSIS_REVIEW = {}
for _f in sorted((ROOT / 'data').glob('register-analysis-review-*.json')):
    for _id, _r in json.loads(_f.read_text(encoding='utf-8'))['entries'].items():
        missing = [a for a in _r['analysis'] if not (ROOT / a).exists()]
        assert not missing, (_id, 'reviewed analysis file missing', missing)
        ANALYSIS_REVIEW[_id] = _r
GAP_DIR = 'data/register-gaps-2026-11/'  # copies listed in the gap manifest are matched through it
DATA_ROOTS = ('data/', 'women-femmes/data/', 'dfo/data/', 'dnd/data/', 'isc/data/')

# Reviewed file identities for records whose dataset landing page returned sibling
# resources. A related resource is not a copy of the named table. Keep the source
# archive unchanged, but restrict reconciliation to these exact publisher files.
REVIEWED_RESOURCE_URLS = {
    'GC-0129': 'https://open.canada.ca/data/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039/resource/85ec7faf-90e5-4015-932b-f24fb97133b2/download/cfppsc_snps09.csv',
    'GC-0151': 'https://open.canada.ca/data/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22/resource/8c22ddff-2ff6-4e33-be6b-a1973005d861/download/cfppsc_snps09-1.csv',
    'GC-0186': 'https://open.canada.ca/data/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/952ee162-1ef9-4c28-9bfd-20e8b02e7f4b/download/ar1c.csv',
    'GC-0198': 'https://www.canada.ca/content/dam/psc-cfp/documents/data-donnees/ar-ra/2016/staff-dot/CFPPSC_AR1O.csv',
    'GC-0218': 'https://open.canada.ca/data/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/adfef7af-54da-4b2a-880e-0cbe2266e6c1/download/ar1ii.csv',
    'GC-0240': 'https://open.canada.ca/data/dataset/26ffad36-ca9b-431c-8f6d-a6df02665e2c/resource/0065a7ca-6495-45fc-a457-5a27e1a28889/download/vha_2.csv',
}



def period_match(period, path):
    """True when a file name carries the entry's period (2018-2019, 2018-19, 2018_2019)."""
    years = re.findall(r'(?:19|20)\d\d', period or '')
    if not years:
        return False
    name = path.rsplit('/', 1)[-1]
    if len(years) >= 2:
        a, b = years[0], years[1]
        return any(x in name for x in (f'{a}-{b}', f'{a}-{b[2:]}', f'{a}_{b}', f'{a}{b[2:]}'))
    return years[0] in name


def size_index():
    """Map byte size to hosted files, using the decompressed size for .gz copies."""
    index = {}
    for p in ROOT.rglob('*'):
        rel = p.relative_to(ROOT).as_posix()
        if (not p.is_file() or not rel.startswith(DATA_ROOTS) or p.suffix in ('.json', '.b64') or 'checksums' in p.name
                or rel.startswith(GAP_DIR)):
            continue
        index.setdefault(p.stat().st_size, []).append((rel, 'file'))
        if p.suffix == '.gz' and p.stat().st_size < 60e6:
            with gzip.open(p, 'rb') as f:
                n = 0
                for block in iter(lambda: f.read(1 << 20), b''):
                    n += len(block)
            index.setdefault(n, []).append((rel, 'decompressed'))
    return index


def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def read_text_files():
    groups = {'visitor': {}, 'assistant': {}, 'departmental': {}, 'analysis': {}}
    org_dirs = set()
    pages = json.loads((ROOT / 'assets/department-pages.json').read_text(encoding='utf-8'))
    for org in pages.get('organizations', []):
        slug = org.get('slug') or org.get('id') or ''
        if slug:
            org_dirs.add(slug.strip('/').split('/')[0])
    # Only registered organization profiles count as departmental pages.
    # Group and history pages can also have department filters and dept-* IDs.
    for p in ROOT.rglob('*'):
        if not p.is_file() or SKIP_DIRS & set(p.parts) or p.name in SELF:
            continue
        if p.suffix not in {'.html', '.json', '.js', '.mjs', '.cjs', '.py'} or p.stat().st_size > 30e6:
            continue
        rel = p.relative_to(ROOT).as_posix()
        text = p.read_text(encoding='utf-8', errors='ignore')
        top = rel.split('/')[0]
        if rel in ('assets/assistant-catalogue.json', 'gc-data-library.js', 'data-catalogue.html'):
            groups['assistant'][rel] = text
        if p.suffix == '.html' or rel.endswith('catalogue.json') or rel.startswith('assets/'):
            groups['visitor'][rel] = text
        if top in org_dirs or rel.startswith('data/department-profiles/') or rel == 'assets/department-pages.json':
            groups['departmental'][rel] = text
        if (rel.startswith('scripts/build-') or rel in ('data/where-data-agree.json', 'data/evidence-review-50.json',
                'data/pses-trend-2019-2024.json', 'data/call-to-action-comparisons.json', 'where-data-agree.js')
                or rel.startswith('systemic-change/')):
            groups['analysis'][rel] = text
    return groups


def keys_for(entry, hosted_paths):
    keys = set()
    url = entry.get('source') or ''
    if url.startswith('http'):
        clean = unquote(url).split('?')[0].rstrip('/')
        keys |= {url, clean}
        tail = clean.split('/')[-1]
        if len(tail) > 12 and '.' in tail:
            keys.add(tail)
        # Resource UUIDs identify a single file; dataset UUIDs alone are too broad.
        m = re.search(r'/resource/(' + UUID.pattern + ')', clean)
        if m:
            keys.add(m.group(1))
    for path in hosted_paths:
        keys.add(path)
        name = path.split('/')[-1]
        # A stored web page is always saved as page-snapshot.html.gz, so the bare
        # name identifies 21 different entries; match it only by its full path.
        if len(name) > 12 and name != 'page-snapshot.html.gz':
            keys.add(name)
    return keys


def matching_files(group, keys):
    """Yield each matching path once so presence checks can stop at the first hit."""
    for path, text in group.items():
        if any(key in text for key in keys):
            yield path


def main():
    register = json.loads(REGISTER.read_text(encoding='utf-8'))
    override_file = ROOT / 'data/source-register-overrides-2026-11-27.json'
    overrides = json.loads(override_file.read_text(encoding='utf-8')) if override_file.exists() else {}
    for e in register['entries']:
        override = overrides.get(e['id'], {})
        # Correct a reviewed label without changing the archived record, source,
        # scope, or inclusion status. Fail closed if the evidence no longer matches.
        if 'name' in override:
            if (e.get('name') != override.get('expectedName')
                    or e.get('source') != override.get('expectedSource')):
                raise ValueError(f"Register name override no longer matches archive: {e['id']}")
            e['name'] = override['name']
        if override.get('source'):
            e['source'] = override['source']
        if e['id'] in REVIEWED_RESOURCE_URLS:
            e['source'] = REVIEWED_RESOURCE_URLS[e['id']]
    prior = {r['id']: r for r in json.loads(PRIOR.read_text(encoding='utf-8'))['rows']}
    checksums = {}
    for line in (ROOT / 'data/checksums.sha256').read_text().splitlines():
        if '  ' in line:
            digest, path = line.split('  ', 1)
            checksums[path] = digest
    large = {f['url']: f for f in json.loads((ROOT / 'data/large-sources-inventory.json').read_text())['files']}
    manifest = {}
    for ds in json.loads((ROOT / 'data/pses-large-manifest.json').read_text())['datasets']:
        for src in ds['sources']:
            manifest[src['url']] = src
    url_paths = {}
    psc = json.loads((ROOT / 'data/psc/catalogue.json').read_text(encoding='utf-8'))
    for f in psc.get('files', []) + psc.get('snps', []):
        if f.get('url') and f.get('path'):
            url_paths.setdefault(f['url'], []).append((f['path'], f.get('sha256')))
    for r in json.loads((ROOT / 'docs/publisher-recovery-2026-11-25.json').read_text())['results']:
        if r.get('publisherUrl') and r.get('path'):
            url_paths.setdefault(r['publisherUrl'], []).append((r['path'], r.get('sha256')))

    eq = json.loads((ROOT / 'assets/equity-reports.json').read_text(encoding='utf-8'))
    for item in eq.get('datasets', []) + eq.get('reports', []):
        for link in item.get('links', []):
            if item.get('source') and link.get('path'):
                url_paths.setdefault(item['source'], []).append((link['path'], None))
    added = json.loads((ROOT / 'assets/added-sources.json').read_text(encoding='utf-8'))
    for pkg in added.get('packages', []):
        for f in pkg.get('files', []):
            url_paths.setdefault(pkg['url'], []).append((f['path'], f.get('sha256')))
    for t in added.get('tables', []):
        for side in ('en', 'fr'):
            if t.get(side, {}).get('path'):
                url_paths.setdefault(t['url'], []).append((t[side]['path'], None))
    # Small public publisher files recovered from the October Drive staging list.
    recovered = ROOT / 'data/october-source-recovery/manifest.json'
    if recovered.exists():
        for item in json.loads(recovered.read_text(encoding='utf-8'))['sources']:
            if item.get('stored') and item.get('path') and item.get('sha256'):
                url_paths.setdefault(item['url'], []).append((item['path'], item['sha256']))
    gaps = {}
    gap_file = ROOT / 'data/register-gaps-manifest.json'
    if gap_file.exists():
        for item in json.loads(gap_file.read_text(encoding='utf-8'))['entries']:
            gaps[item['id']] = [dict(f, datasetLevel=item.get('datasetLevel', False)) for f in item.get('files', []) if f.get('stored')]
    # Original staging-copy checks are independent of repository checksums. Recheck
    # each recorded hosted Git blob so later edits cannot inherit old evidence.
    audited = {}
    byte_audit = ROOT / 'docs/drive-original-byte-verification-2026-11-27.json'
    encoding_audit = ROOT / 'docs/employer-source-encoding-verification-2026-11-27.json'
    if byte_audit.exists():
        for rec in json.loads(byte_audit.read_text(encoding='utf-8'))['records']:
            if rec.get('path') and (rec.get('match') or rec.get('decodedTextMatch')):
                audited[rec['path']] = (rec['hostedGitBlob'], 'drive-original-byte-match' if rec.get('match') else 'drive-original-decoded-text-match')
    if encoding_audit.exists():
        for rec in json.loads(encoding_audit.read_text(encoding='utf-8'))['rows']:
            if rec.get('expected') == rec.get('actual') and rec.get('blob'):
                audited.setdefault(rec['path'], (rec['blob'], 'drive-original-decoded-text-match'))

    october_audit = ROOT / 'docs/drive-october-file-reconciliation-2026-11-29.json'
    if october_audit.exists():
        for rec in json.loads(october_audit.read_text(encoding='utf-8'))['rows']:
            evidence = rec.get('byteVerification') or {}
            if rec.get('status') == 'exact-drive-byte-match' and evidence.get('match') and evidence.get('gitBlob'):
                for path in evidence.get('paths', []) + ([evidence['path']] if evidence.get('path') else []):
                    audited[path] = (evidence['gitBlob'], 'drive-original-byte-match')

    # Independent November 29 original survey audit. Gzip copies are checked
    # against the original uncompressed SHA-256, not their compressed bytes.
    survey_paths = {}
    for audit_name in ('drive-survey-byte-verification-2026-11-29.json',
                       'drive-staffing-workforce-byte-verification-2026-11-29.json'):
        survey_audit = ROOT / 'docs' / audit_name
        if survey_audit.exists():
            for rec in json.loads(survey_audit.read_text(encoding='utf-8'))['rows']:
                for path in rec['exactPaths']:
                    survey_paths[path] = (rec['sha256'], False)
                for item in rec['archiveMatches']:
                    if item['path'].endswith('.gz'):
                        survey_paths[item['path']] = (rec['sha256'], True)
    psc_by_path = {f['path']: f for f in psc.get('files', []) if f.get('path') and f.get('sha256')}

    @lru_cache(maxsize=None)
    def audited_method(path):
        survey = survey_paths.get(path)
        p = ROOT / path
        if survey and p.is_file():
            expected, compressed = survey
            digest = hashlib.sha256()
            with (gzip.open(p, 'rb') if compressed else p.open('rb')) as f:
                for block in iter(lambda: f.read(1 << 20), b''):
                    digest.update(block)
            if digest.hexdigest() == expected:
                return 'drive-original-byte-match'
        item = audited.get(path)
        p = ROOT / path
        if not item or not p.is_file():
            return None
        body = p.read_bytes()
        blob = hashlib.sha1(b'blob ' + str(len(body)).encode('ascii') + b'\0' + body).hexdigest()
        return item[1] if blob == item[0] else None

    sizes = size_index()
    url_count = {}
    for x in register['entries']:
        url_count[x.get('source')] = url_count.get(x.get('source'), 0) + 1

    def url_candidates(url, entry):
        """Hosted files a catalogue links to this publisher address. When several register
        entries share one dataset address, keep only files named for this entry's period,
        and only if they are one table (allowing CSV/XLSX and English/French copies)."""
        items = [(p, d) for p, d in url_paths.get(url, []) if (ROOT / p).is_file()]
        if url_count.get(url, 0) <= 1:
            return items
        items = [(p, d) for p, d in items if period_match(entry.get('period'), p)]
        stems = {re.sub(r'(-(en|fr))?\.(csv|xlsx|xls|csv\.gz)$', '', p) for p, _ in items}
        return items if len(stems) == 1 else []
    groups = read_text_files()
    rows, counts = [], {k: 0 for k in ('verified', 'hosted', 'downloadable', 'searchable',
                                         'departmental', 'analysis', 'excluded', 'noEvidence')}
    for e in register['entries']:
        url = e.get('source') or ''
        candidates = []  # (path, expected sha, how)
        # Explicit paths from the reviewed inventory: presence is not original-source verification.
        for path in overrides.get(e['id'], {}).get('paths', []):
            candidates.append((path, None, 'reviewed-inventory-path', {}))
        for m in prior.get(e['id'], {}).get('matches', []):
            candidates.append((m.get('path'), m.get('sha256'), m.get('type'), m))
        for path, digest in url_candidates(url, e):
            candidates.append((path, digest, 'publisher-catalogue', {}))
        if e['id'] in REVIEWED_RESOURCE_URLS:
            candidates = [(p, d, 'publisher-catalogue', {}) for p, d in url_paths.get(url, []) if (ROOT / p).is_file()]
        hosted, verified = [], None
        for path, digest, how, m in candidates:
            if not path:
                continue
            if m.get('branch') == 'pses-data':
                src = manifest.get(url)
                inv = large.get(url)
                if src and len(src.get('parts', [])) == m.get('parts'):
                    hosted.append('pses-data:' + path)
                    if src.get('sha256') in {(inv or {}).get('sha256'), m.get('sha256')}:
                        verified = verified or 'partition-manifest-hash'
                continue
            p = ROOT / path
            if not p.is_file():
                continue
            hosted.append(path)
            expected = digest
            if expected and sha256(p) == expected:
                verified = 'sha256'
            elif expected and p.suffix == '.gz' and hashlib.sha256(gzip.decompress(p.read_bytes())).hexdigest() == expected:
                verified = 'sha256-of-decompressed-original'
        _rm = re.search(r'/resource/([0-9a-f-]{36})', url)
        if _rm and _rm.group(1) in RESTORED and not hosted:
            hosted = RESTORED[_rm.group(1)]['paths']
            if RESTORED[_rm.group(1)]['match']:
                verified = 'publisher-check-sha256-and-rows'
        size = None if e['id'] in REVIEWED_RESOURCE_URLS else e.get('bytes')
        same = sizes.get(size, []) if size and size > 400 else []
        if hosted and not verified and any(p in hosted for p, _ in same):
            verified = 'exact-size-' + next(h for p, h in same if p in hosted)
        stored_copy = any(f.get('path') or f.get('branch') == 'pses-data' for f in gaps.get(e['id'], []))
        if not hosted and not verified and len(same) == 1 and not stored_copy:
            # One hosted file has exactly the register's byte count: that file is the copy.
            # An entry with its own stored copy is identified by that copy, not by a size coincidence.
            path, how = same[0]
            hosted = [path]
            verified = 'exact-size-' + how
        gap_files = gaps.get(e['id'], [])
        # A dataset-level download stores every file on the shared dataset page. When some of them have exactly the
        # register's recorded size for this entry, those are this entry's file (for example the French table only);
        # the others belong to sibling entries and are not this entry's copy.
        exact = [f for f in gap_files if e.get('bytes') and f.get('bytes') == e.get('bytes')]
        if exact and len(exact) < len(gap_files):
            gap_files = exact
        # English and French tables can have the same size: an entry named "(EN)" or "(FR)" keeps its own language.
        lang = re.search(r'\((EN|FR)\)\s*$', e.get('name', ''))
        if lang and len(gap_files) > 1:
            french = lambda f: bool(re.search(r'(effectif|statistiques|-mars-|[-_]fr(a)?[._-]|francais)', (f.get('url') or f.get('path') or '').lower()))
            same_lang = [f for f in gap_files if french(f) == (lang.group(1) == 'FR')]
            if same_lang: gap_files = same_lang
        for f in gap_files:
            if e['id'] in REVIEWED_RESOURCE_URLS and f.get('url') != url:
                continue
            # Copies made by scripts/fetch-register-gaps.py: check the stored bytes again.
            if f.get('path') and (ROOT / f['path']).is_file():
                p = ROOT / f['path']
                ok = hashlib.sha256(gzip.decompress(p.read_bytes())).hexdigest() == f['sha256']
                hosted.append(f['path'])
                if ok and not verified:
                    verified = ('page-snapshot' if f.get('kind') == 'page-snapshot' else
                                'dataset-level-copy' if f.get('datasetLevel') else 'sha256-recorded-at-download')
            elif f.get('branch') == 'pses-data':
                hosted.append('pses-data:' + f['directory'])
                if not verified and sum(x['rows'] for x in f['parts']) == f.get('rows'):
                    verified = 'sha256-recorded-at-download'
        # Only promote a multi-file entry when every hosted path has been audited.
        audit_methods = [audited_method(p) for p in set(hosted)]
        if (not verified or verified.startswith('exact-size-')) and audit_methods and all(audit_methods):
            verified = ('drive-original-decoded-text-match' if 'drive-original-decoded-text-match' in audit_methods else 'drive-original-byte-match')
        expected_snapshots = overrides.get(e['id'], {}).get('snapshots', [])
        snapshot_coverage = None
        if expected_snapshots:
            expected_urls = {f['url'] for f in expected_snapshots}
            archived_urls = {f.get('url') for f in gaps.get(e['id'], [])
                             if f.get('url') in expected_urls and f.get('path')
                             and (ROOT / f['path']).is_file() and f.get('sha256')
                             and hashlib.sha256(gzip.decompress((ROOT / f['path']).read_bytes())).hexdigest() == f['sha256']}
            missing_urls = sorted(expected_urls - archived_urls)
            snapshot_coverage = {'expected': len(expected_urls), 'verifiedCopies': len(expected_urls & archived_urls),
                                 'complete': not missing_urls, 'missingUrls': missing_urls}
        if e['id'] in RULE_EXCLUDED:
            hosted = []
            verified = None
        hosted = sorted(set(hosted))
        plain = [h for h in hosted if not h.startswith('pses-data:')]
        # Same publisher dataset UUID and exact filename identify a PSC resource.
        # Require its recorded publisher-download hash to match the actual file.
        if verified and verified.startswith('exact-size-') and len(hosted) == 1:
            f = psc_by_path.get(hosted[0])
            dataset = re.search(r'/dataset/(' + UUID.pattern + r')', url)
            if (f and dataset and dataset.group(1) in f.get('url', '')
                    and f.get('file', '').lower() in e['name'].lower()
                    and sha256(ROOT / hosted[0]) == f['sha256']):
                verified = 'sha256'
        keys = keys_for(e, plain + [h.split(':', 1)[1] for h in hosted if h.startswith('pses-data:')])
        link_keys = keys if plain else {k for k in keys if not k.startswith('data/')}
        # A shared dataset landing page does not establish that every individual
        # resource is searchable. Require a resource-specific link or hosted path.
        search_keys = keys.copy()
        if url_count.get(url, 0) > 1:
            search_keys.discard(url)
            search_keys.discard(unquote(url).split('?')[0].rstrip('/'))
        status = {
            'verified': verified or False,
            'hosted': hosted,
            'downloadable': bool(hosted) and next(matching_files(groups['visitor'], keys), None) is not None,
            'searchable': next(matching_files(groups['assistant'], search_keys), None) is not None,
            'departmental': sum(1 for _ in matching_files(groups['departmental'], link_keys)),
            'analysis': sorted(matching_files(groups['analysis'], keys)),
            'excluded': None,
        }
        # A multi-file entry may be partially verified; disclose per-file evidence
        # without promoting the entire entry or equating derived tables to originals.
        review = ANALYSIS_REVIEW.get(e['id'])
        if review:   # a person or session read the code: replaces the text-match result for this entry only
            status['analysis'] = review['analysis']
            status['analysisReview'] = review['verdict']
        verified_paths = [{'path': p, 'method': audited_method(p)} for p in plain if audited_method(p)]
        if verified_paths:
            status['verifiedDrivePaths'] = verified_paths
        if snapshot_coverage is not None:
            status['snapshotCoverage'] = snapshot_coverage
        if e['id'] in RULE_EXCLUDED:
            status['excluded'] = RULE_EXCLUDED[e['id']]
        elif not e.get('approved'):
            status['excluded'] = 'not approved in the source register'
        elif e.get('inventoryStatus') in EXCLUDED_STATUS:
            status['excluded'] = 'register status: ' + e['inventoryStatus']
        # Excluded inventory records remain in the register for audit, but must
        # never advertise a download or analytical coverage on this public site.
        # In particular, a coincidental file-size match is not a source identity.
        if status['excluded']:
            status.update(verified=False, hosted=[], downloadable=False, searchable=False,
                          departmental=0, analysis=[])
            status.pop('verifiedDrivePaths', None)
            status.pop('snapshotCoverage', None)
        for k in ('verified', 'hosted', 'downloadable', 'searchable', 'departmental', 'analysis'):
            if status[k]:
                counts[k] += 1
        if status['excluded']:
            counts['excluded'] += 1
        elif not any(status[k] for k in ('hosted', 'searchable', 'departmental', 'analysis')):
            counts['noEvidence'] += 1
        rows.append({'id': e['id'], 'name': e['name'], 'family': e['family'], 'period': e.get('period'),
                     'publisher': e.get('publisher'), 'source': url, 'inventoryStatus': e.get('inventoryStatus'),
                     'approved': e.get('approved'), **status})
    out = {
        'asOf': '2026-11-29',
        'register': REGISTER.relative_to(ROOT).as_posix(),
        'method': ('Each register entry is checked against the current repository: recorded SHA-256 values, '
                   'the pses-data partition manifest, original Drive staging-file byte or decoded-text checks, publisher URLs, resource UUIDs, file names and repository '
                   'paths. Counts for departmental pages are the number of organization files citing the source. '
                   'Hosted and verified are entry-level indicators of at least one copy, not proof that all editions or languages are held. Multi-report snapshot coverage is reported separately. No match means no evidence was found in this repository, not that the source is unavailable.'),
        'entries': len(rows),
        'counts': counts,
        'rows': rows,
    }
    text = json.dumps(out, ensure_ascii=False, indent=1) + '\n'
    if '--check' in sys.argv:
        stored = OUT.read_text(encoding='utf-8') if OUT.exists() else None
        if stored != text:
            print('SOURCE REGISTER DRIFT:', json.dumps(summarize_drift(stored, out), ensure_ascii=False), file=sys.stderr)
            sys.exit('source-register-status.json is out of date: run scripts/reconcile-source-register.py')
        print('SOURCE REGISTER STATUS: current;', json.dumps(counts))
        return
    OUT.write_text(text, encoding='utf-8')
    print('SOURCE REGISTER STATUS:', len(rows), 'entries', json.dumps(counts))


if __name__ == '__main__':
    main()
