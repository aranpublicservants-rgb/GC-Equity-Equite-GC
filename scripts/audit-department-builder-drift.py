#!/usr/bin/env python3
"""Run the legacy generator only in an isolated detached Git worktree.
Compare content, embedded data, controls, navigation and scripts without applying changes.
Never commits, stages, or changes a published department page.
"""
import argparse, collections, hashlib, json, re, subprocess, sys, tempfile
from html.parser import HTMLParser
from pathlib import Path

AUDIT_HOME=Path(__file__).resolve().parents[1]
R=AUDIT_HOME
BUILDER = 'scripts/build-department-pages.py'
NRC_OLD = '   pattern=r\'<section aria-labelledby="\'+re.escape(key)+r\'">[\\s\\S]*?</section>\''
NRC_NEW = '   pattern=r\'(?m)^<section aria-labelledby="\'+re.escape(key)+r\'">[\\s\\S]*?</section>(?=\\n<section aria-labelledby=|\\n</article>)\''

def normalize_nrc_baseline(text):
    """Apply only the audited boundary correction, not the PR builder."""
    if NRC_OLD not in text:
        return text, False
    start = " if slug=='national-research-council-of-canada':"
    end = " (folder/'index.html').write_text(body)"
    before, sep, tail = text.partition(start)
    block, stop, after = tail.partition(end)
    if not sep or not stop or text.count(NRC_OLD) != 1 or block.count(NRC_OLD) != 1:
        raise SystemExit('Baseline NRC patch is not an exact single reviewed match.')
    return before + sep + block.replace(NRC_OLD,NRC_NEW,1) + stop + after, True

def git(*args,cwd=None):
    return subprocess.check_output(['git',*args],cwd=cwd or R,text=True)
def readj(p): return json.loads(p.read_text(encoding='utf-8'))
def digest(s): return hashlib.sha256(s.encode('utf-8')).hexdigest()
def clean(s): return ' '.join(s.split())
class Profile(HTMLParser):
    def __init__(self,raw):
        super().__init__(convert_charrefs=True)
        self.ids=collections.Counter(); self.links=collections.Counter(); self.scripts=collections.Counter()
        self.controls=collections.Counter(); self.sections={}; self.stack=[]; self.text=[]; self.data=None
        self.feed(raw)
        m=re.search(r'<script\b[^>]*\bid=["\']dp-data["\'][^>]*>(.*?)</script>',raw,re.S|re.I)
        if m:
            try:self.data=json.loads(m.group(1))
            except ValueError:self.data={'_invalid_json':True}
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'):self.ids[a['id']]+=1
        if tag=='a' and a.get('href'):self.links[a['href']]+=1
        if tag=='script' and a.get('src'):self.scripts[a['src'].split('?')[0]]+=1
        if tag in ('select','input','button','textarea','table','canvas','svg'):
            self.controls[tag]+=1
        if tag=='section':
            key=a.get('aria-labelledby') or a.get('id') or ''
            self.stack.append(key)
            if key:self.sections.setdefault(key,[])
    def handle_endtag(self,tag):
        if tag=='section' and self.stack:self.stack.pop()
    def handle_data(self,data):
        if self.stack:
            for key in self.stack:
                if key:self.sections[key].append(data)
    def fingerprints(self):
        return {k:digest(clean(' '.join(v))) for k,v in self.sections.items()}
def difference(a,b):
    """Report lost items including multiplicities, not only presence."""
    return dict(a-b)
def compare(path,before,after):
    a,b=Profile(before),Profile(after); x,y=a.fingerprints(),b.fingerprints()
    da,db=a.data,b.data
    keys=sorted(k for k in (set(da or {})|set(db or {})) if (da or {}).get(k)!=(db or {}).get(k))
    sections=sorted(k for k in x.keys()&y.keys() if x[k]!=y[k])
    # The separately maintained ARAN recourse page is an exact redirect to GC
    # Equity, preserving the query and fragment. Keep raw losses too; a lower
    # link count can still indicate removed context, not only a renamed URL.
    def canonical_links(links):
        result=collections.Counter()
        for url,count in links.items():
            prefix='https://aranpublicservants-rgb.github.io/aran-raar/recourse/'
            if url==prefix or url.startswith(prefix+'?') or url.startswith(prefix+'#'):
                url='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/recourse/'+url[len(prefix):]
            result[url]+=count
        return result
    return {'path':path,'before_sha256':digest(before),'after_sha256':digest(after),
            'removed_sections':sorted(set(x)-set(y)),'added_sections':sorted(set(y)-set(x)),
            'changed_sections':sections,
            'section_text_differences':{k:{'before':clean(' '.join(a.sections[k])),'after':clean(' '.join(b.sections[k]))} for k in sections},
            'lost_ids':difference(a.ids,b.ids),'lost_links':difference(a.links,b.links),
            'lost_links_after_reviewed_redirects':difference(canonical_links(a.links),canonical_links(b.links)),
            'lost_scripts':difference(a.scripts,b.scripts),'lost_controls':difference(a.controls,b.controls),
            'changed_embedded_keys':keys,
            'embedded_value_differences':{k:{'before_present':k in (da or {}),'after_present':k in (db or {}),'before':(da or {}).get(k),'after':(db or {}).get(k)} for k in keys},
            'embedded_data_equal':da==db}
def additive_mapping(old,new):
    """Identify additions without interpreting them as verified data."""
    if isinstance(old,dict) and isinstance(new,dict):
        return all(k in new and additive_mapping(v,new[k]) for k,v in old.items())
    return old==new

def dispositions(profile):
    """Route every changed field/section to a concrete review; never approve it."""
    data={}
    for key,diff in profile['embedded_value_differences'].items():
        old,new=diff['before'],diff['after']
        if key in ('catalogueCount','rawCatalogueCount'):
            action='Reconcile exact matched catalogue paths and employer scope against current main; do not infer coverage from counts.'
        elif key=='cta':
            action=('Additive record; verify new fields against the exact employer source.' if additive_mapping(old,new) else 'Review changed commitment values and exact employer source.')
        elif key=='publications':
            action='Verify original URL, title, language, reporting period, and employer scope for every added or altered record.'
        elif key=='sections':
            action='Check section eligibility and its exact source; retain previous reviewed sections and labels.'
        else:
            action='Review original and candidate values against exact source and population before any change.'
        data[key]={'status':'requires-review','action':action}
    sections={}
    for key in sorted(set(profile['changed_sections']+profile['added_sections']+profile['removed_sections'])):
        if key in ('missing','lacunes'):
            action='Preserve reviewed limitations; validate every changed coverage assertion against current evidence.'
        elif key in ('recourse','recours'):
            action='Preserve reviewed wording and verify each changed link and case-library claim; URL normalization alone is insufficient.'
        elif key in ('experience','experience-fr','harassment','harcelement','accommodation','mesures-adaptation'):
            action='Verify question code, selected measure, wording, values, suppression, and accessible chart/table agreement.'
        elif key in ('publications','publications-fr','accessibility-plan','plan-accessibilite'):
            action='Verify source records, bilingual publication identity and employer-specific applicability.'
        else:
            action='Preserve reviewed wording until the proposed change is verified against source material.'
        sections[key]={'status':'requires-review','action':action}
    return {'embedded_fields':data,'sections':sections,'link_review_required':bool(profile['lost_links']),'preservation_failure':bool(profile['removed_sections'] or profile['lost_ids'] or profile['lost_scripts'] or profile['lost_controls'] or profile['lost_links_after_reviewed_redirects'])}

# Source-aware review of the survey panels: preserve all table text and
# distinguish a changed chart's selected measures from a wording-only change.
SURVEY_SECTIONS={'experience':'en','experience-fr':'fr','harassment':'en','harcelement':'fr','accommodation':'en','mesures-adaptation':'fr'}
TABLE_HEADER=re.compile(r'(?=Question Published result Rounded responses|Question Résultat publié Réponses arrondies)')
def survey_review(profile):
    result={}
    for key,lang in SURVEY_SECTIONS.items():
        diff=profile['section_text_differences'].get(key)
        if not diff:continue
        a=TABLE_HEADER.split(diff['before'],maxsplit=1);b=TABLE_HEADER.split(diff['after'],maxsplit=1)
        # The full suffix includes the actual published table, all suppression
        # text, historical comparisons, source labels, cautions and controls.
        identical=len(a)==len(b)==2 and a[1]==b[1]
        old_codes=re.findall(r'\bQ(\d+[a-z]?)\b',a[0],re.I)
        new_codes=re.findall(r'\bQuestion\s+(\d+[a-z]?)\.',b[0],re.I)
        result[key]={'table_and_following_text_equal':identical,'previous_chart_codes':old_codes,'candidate_chart_codes':new_codes,
            'removed_chart_codes':sorted(set(old_codes)-set(new_codes)),'added_chart_codes':sorted(set(new_codes)-set(old_codes)),
            'status':'requires-review' if not identical or old_codes!=new_codes else 'wording-candidate'}
    return result

def check(work,script,*args):
    p=subprocess.run([sys.executable,str(work/script),*args],cwd=work,text=True,capture_output=True)
    return {'script':script,'exit':p.returncode,'stdout':p.stdout[-4000:],'stderr':p.stderr[-4000:]}
def main():
    global R
    p=argparse.ArgumentParser()
    p.add_argument('--output',required=True)
    p.add_argument('--baseline-checkout',type=Path)
    p.add_argument('--baseline-commit')
    args=p.parse_args()
    if (args.baseline_checkout is None) != (args.baseline_commit is None):
        p.error('baseline checkout and commit must be supplied together')
    if args.baseline_checkout is not None:
        R=args.baseline_checkout.resolve()
        if (not re.fullmatch(r'[0-9a-f]{40}',args.baseline_commit)
                or R==AUDIT_HOME or not (R/'.git').is_file()
                or Path(git('rev-parse','--show-toplevel').strip()).resolve()!=R
                or git('rev-parse','HEAD').strip()!=args.baseline_commit
                or subprocess.run(['git','symbolic-ref','-q','HEAD'],cwd=R,capture_output=True).returncode!=1):
            p.error('baseline must be a separate detached worktree at the pinned commit')
        if (AUDIT_HOME/BUILDER).read_text(encoding='utf-8').count(NRC_NEW)!=1:
            p.error('current builder does not contain the same reviewed NRC boundary')
    dest=Path(args.output).resolve()
    # Never write an audit report inside the source checkout.
    if dest.is_relative_to(R):raise SystemExit('Choose an output path outside the repository.')
    baseline=git('rev-parse','HEAD').strip()
    if git('status','--porcelain').strip():raise SystemExit('Use a clean checkout so the review baseline is reproducible.')
    # Verify the guard refuses both ordinary invocation and an explicit review flag in this checkout.
    normal=check(R,'scripts/build-department-pages.py')
    flagged=check(R,'scripts/build-department-pages.py','--isolated-review')
    if normal['exit']==0 or flagged['exit']==0 or 'Legacy generator disabled' not in normal['stderr'] or 'Legacy generator disabled' not in flagged['stderr']:
        raise SystemExit('Builder write guard did not refuse the current checkout.')
    if git('status','--porcelain').strip():raise SystemExit('Guard check altered the checkout.')
    with tempfile.TemporaryDirectory(prefix='gce-department-review-') as tmp:
        work=Path(tmp)/'checkout';git('worktree','add','--detach',str(work),baseline)
        try:
            reg=readj(work/'assets/department-pages.json')
            paths=[o['path']+'index.html' for o in reg['organizations']]
            (work/'.department-builder-review').write_text(str(work.resolve()),encoding='utf-8')
            nrc_normalized=False
            if args.baseline_checkout is not None:
                candidate=work/BUILDER
                with candidate.open(encoding='utf-8',newline='') as handle:
                    original=handle.read()
                fixed,nrc_normalized=normalize_nrc_baseline(original)
                if nrc_normalized:
                    candidate.write_bytes(fixed.encode('utf-8'))
            run=check(work,'scripts/build-department-pages.py','--isolated-review')
            if run['exit']==0:
                shell=check(work,'scripts/apply-shared-shell.py')
                gaps=check(work,'scripts/patch-department-evidence-gap-key.py')
                tests=[check(work,'scripts/check-all-department-pages.py'),check(work,'scripts/check-dedicated-departments.py')]
            else:shell=None;gaps=None;tests=[]
            changed=git('diff','--name-only','HEAD',cwd=work).splitlines()
            profiles=[]
            for path in paths:
                if path in changed:
                    old=(R/path).read_text(encoding='utf-8');new=(work/path).read_text(encoding='utf-8') if (work/path).exists() else ''
                    profile=compare(path,old,new)
                    profile['reconciliation']=dispositions(profile)
                    profile['survey_review']=survey_review(profile)
                    profiles.append(profile)
            nrc='national-research-council-of-canada/index.html'
            protected=('who-works','qui-travaille','hiring','embauche')
            old=Profile((R/nrc).read_text(encoding='utf-8')).fingerprints()
            candidate=Profile((work/nrc).read_text(encoding='utf-8')).fingerprints()
            if run['exit']==0 and any(key not in old or old[key]!=candidate.get(key) for key in protected):
                raise SystemExit('Reviewed NRC section wording changed in candidate; do not publish.')
            summary={'registered_profiles':len(paths),'changed_profiles':len(profiles),
                'changed_other_files':[p for p in changed if p not in paths],
                'profiles_with_changed_embedded_data':sum(not p['embedded_data_equal'] for p in profiles),
                'profiles_with_lost_ids':sum(bool(p['lost_ids']) for p in profiles),
                'profiles_with_lost_links':sum(bool(p['lost_links']) for p in profiles),
                'profiles_with_lost_scripts':sum(bool(p['lost_scripts']) for p in profiles),
                'profiles_with_lost_controls':sum(bool(p['lost_controls']) for p in profiles),
                'profiles_with_changed_sections':sum(bool(p['changed_sections']) for p in profiles),
                'profiles_with_lost_links_after_reviewed_redirects':sum(bool(p['lost_links_after_reviewed_redirects']) for p in profiles),
                'overlap_data_and_sections':sum(not p['embedded_data_equal'] and bool(p['changed_sections']) for p in profiles),
                'overlap_links_and_sections':sum(bool(p['lost_links']) and bool(p['changed_sections']) for p in profiles),
                'overlap_data_and_links':sum(not p['embedded_data_equal'] and bool(p['lost_links']) for p in profiles)}
            # Count affected profiles per feature, not occurrences of repeated links.
            def affected(key):
                counts=collections.Counter()
                for profile in profiles:counts.update(set(profile[key]))
                return dict(counts.most_common())
            priorities={key:affected(key) for key in ('removed_sections','added_sections','changed_sections','changed_embedded_keys','lost_ids','lost_links','lost_links_after_reviewed_redirects','lost_scripts','lost_controls')}
            report={'baseline':baseline,'normalized_legacy_nrc_boundary':nrc_normalized,'normal_invocation_refused':True,'flagged_normal_invocation_refused':True,
                'summary':summary,'reconciliation_priorities':priorities,'protected_nrc_sections':list(protected),'survey_review_summary':{'sections_checked':sum(len(p['survey_review']) for p in profiles),'sections_with_identical_table_suffix':sum(v['table_and_following_text_equal'] for p in profiles for v in p['survey_review'].values()),'sections_with_changed_chart_selection':sum(v['previous_chart_codes']!=v['candidate_chart_codes'] for p in profiles for v in p['survey_review'].values())},'builder':run,'shared_shell':shell,'evidence_gap_patch':gaps,'candidate_checks':tests,'profiles':profiles,
                'safe_to_publish':False,'reason':'Legacy generator output is a review candidate only. A passing check does not establish preservation of reviewed wording or controls.'}
            dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
            print(json.dumps({'summary':summary,'top_changed_sections':list(priorities['changed_sections'].items())[:15],'top_changed_embedded_keys':list(priorities['changed_embedded_keys'].items())[:15],'top_lost_links':list(priorities['lost_links'].items())[:15],'builder_exit':run['exit'],'candidate_checks':[(t['script'],t['exit']) for t in tests],'output':str(dest)},ensure_ascii=False))
        finally:git('worktree','remove','--force',str(work))
    if git('status','--porcelain').strip():raise SystemExit('Original checkout changed during audit.')
    if run['exit']!=0:raise SystemExit(run['exit'])
    if shell['exit']!=0 or gaps['exit']!=0:raise SystemExit('Candidate shell or evidence-gap patch failed; inspect report.')
if __name__=='__main__':main()
