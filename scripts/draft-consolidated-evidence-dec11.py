import json, pathlib, re, subprocess
ROOT=pathlib.Path(".")
BASE="077bead4777aa43652ce3c505dd1fa11d4f6ceb2"
MAIN="e6ad6e1a0805f307239c286dccb41de24246a85d"
PLACEMENTS="f2aa65cfa7f2b02c2d229be1af150852a35d68e8"
WAVE9="81540ea65aea35b51790c0d6a73f70c491a832ec"
ASC="0f7d2473f5836e00d2329abc9bec065a5f0d00cf"
EXEC="a60e144d789c4eb09397320c09680009162d5de3"
SCOPE="b93f4ca09d1fb1d7d811aba1b13f3277dcb1d545"
WAVE9_BASE="261b83a80088ee8bf379a0143c6e46ceccf85083"
def show(ref,path):
    return subprocess.check_output(["git","show",ref+":"+path])
def read(path):
    return (ROOT/path).read_bytes()
def write(path,content):
    p=ROOT/path
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_bytes(content)
def copy_checked(ref,path,oldref=BASE,new=False):
    if new:
        assert not (ROOT/path).exists(),path
    else:
        assert read(path)==show(oldref,path),("unexpected existing change",path)
    write(path,show(ref,path))
    assert read(path)==show(ref,path)
def append_checked(path,prior,after):
    before=show(prior,path); candidate=show(after,path)
    assert candidate.startswith(before) and len(candidate)>len(before),path
    suffix=candidate[len(before):]
    current=read(path)
    assert suffix not in current,path
    write(path,current+suffix)
    assert read(path)[:-len(suffix)]==current,path

# Four ASC paths (one new CSV) and two scope correction paths. Preserve all source bytes.
for p in ["accessibility-standards-canada/index.html","assets/department-pages.json"]:
    copy_checked(ASC,p)
copy_checked(ASC,"accessibility-standards-canada/data/accessibility-standards-canada-pses2024-branch-by-group-20261207.csv",new=True)
for p in ["pride-fierte/index.html","scripts/build-group-hubs-pages.py"]:
    copy_checked(SCOPE,p)
append_checked("docs/project-inventory/work-queue.md",BASE,ASC)

# Copy exact verified executive data, and only the historical blocks from the two pages.
csv="data/tbs-executives-wfa-2019.csv"
copy_checked(EXEC,csv,new=True)
p="women-femmes/index.html"
old=show(BASE,p); cand=show(EXEC,p); current=read(p)
match=re.search(rb'\n<h3 id="car-executive-benchmark-2019">.*?(?=<h3 id="car-flows">)',cand,re.S)
assert match and cand.replace(match.group(),b"",1)==old,p
block=match.group(); anchor=b'<h3 id="car-flows">'
assert current.count(anchor)==1 and block not in current,p
new=current.replace(anchor,block+anchor,1)
assert new.replace(block,b"",1)==current,p
write(p,new)
p="accessibility-inclusion/disability-data.html"
old=show(BASE,p); cand=show(EXEC,p); current=read(p)
matches=list(re.finditer(rb'\n<h3 id="executives-wfa-2019-(?:en|fr)">.*?href="\.\./data/tbs-executives-wfa-2019\.csv" download>[^<]+</a>\.</p>\n',cand,re.S))
assert len(matches)==2,p
stripped=cand
new=current
for m in matches:
    block=m.group()
    stripped=stripped.replace(block,b"",1)
    # A unique context directly preceding each previously verified insertion.
    anchor=cand[m.start()-1000:m.start()]
    assert new.count(anchor)==1 and block not in new,p
    new=new.replace(anchor,anchor+block,1)
assert stripped==old,p
inverse=new
for m in matches:
    inverse=inverse.replace(m.group(),b"",1)
assert inverse==current,p
write(p,new)

# Wave 9: preserve exact previously verified source-derived CSV and summary bytes.
for p in ["data/wave9-departmental-ee-2026-12/cse-ee-representation-2010-to-2020.csv","data/wave9-departmental-ee-2026-12/csis-ee-representation-1988-1989-to-2018-2019.csv","data/wave9-departmental-ee-2026-12/csps-ee-representation-2018-2019-to-2024-2025.csv","data/wave9-departmental-ee-2026-12/wave9-summary.json","scripts/build-wave9-departmental-ee.py"]:
    copy_checked(WAVE9,p,new=True)
p="data/view-summaries.json"
current=read(p); before=json.loads(current); incoming=json.loads(show(WAVE9,p))
entry=incoming["summaries"]["wave9"]
assert "wave9" not in before["summaries"]
anchor=b'  "wave8": "data/wave8-pses-data-2026-12/wave8-summary.json"'
assert current.count(anchor)==1,p
replacement=anchor+b',\n  "wave9": '+json.dumps(entry).encode()
new=current.replace(anchor,replacement,1)
assert new.replace(replacement,anchor,1)==current,p
write(p,new)
p="scripts/check-site.py"
current=read(p)
anchor=b"subprocess.run(['python3','scripts/build-source-page-coverage.py','--check'],cwd=ROOT,check=True)"
assert current.count(anchor)==1,p
new=current.replace(anchor,b"subprocess.run(['python3','scripts/build-wave9-departmental-ee.py','--check'],cwd=ROOT,check=True)\nsubprocess.run(['python3','-c','from scripts.wave_lib import rebuild_dept_index; rebuild_dept_index(check_only=True)'],cwd=ROOT,check=True)\n"+anchor,1)
assert b"scripts/build-wave9-departmental-ee.py" not in current,p
write(p,new)
append_checked("docs/project-inventory/work-queue.md",WAVE9_BASE,WAVE9)
print("Preserved exact ASC, executive, scope and Wave 9 source files; historical block inverse checks passed.")
