import csv, io, json, pathlib, re, subprocess
from collections import Counter

CONFIG = json.loads(pathlib.Path("docs/project-inventory/draft-historical-waves-dec11.json").read_text())
root = pathlib.Path(".")
allowed = set()
report = []
def show(ref, path):
    return subprocess.check_output(["git","show",ref+":"+path])
def rowcount(raw):
    return len(list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))))
def heading_text(fragment):
    return re.sub("<[^>]+>", "", fragment)
patterns = {
    "pses": r"(?i)(?:PSES|SAFF|Employee Survey|fonctionnaires fédéraux)[\s,]*(?:de\s*)?2011",
    "staffing": r"(?i)(?:Survey of Staffing|Enquête sur la dotation|Sondage sur la dotation).{0,35}2011",
    "fte": r"(?i)full.time equivalents|équivalents temps plein"
}
for wave in CONFIG:
    for page, csvpath in wave["pairs"]:
        relative = csvpath.split("/",1)[1]
        label = str(wave["n"]) + ":" + page
        current = root / page
        target = root / csvpath
        try:
            original = show(wave["ref"],page).decode("utf-8")
            raw = show(wave["ref"],csvpath)
            actual = rowcount(raw)
            if actual != wave["rows"]:
                raise ValueError("unexpected CSV row count: "+str(actual))
            records = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
            if not records or any(not any(k in row.get("source",row.get("source_id","")) for k in wave["ids"]) for row in records):
                raise ValueError("source identification mismatch")
            if wave["kind"]=="fte" and list(records[0]) != ["section","fiscal_year","planned_fte","actual_fte","difference_fte","programs_in_file","note","source"]:
                raise ValueError("unexpected FTE columns")
            s = current.read_bytes().decode("utf-8")
            if relative in s:
                if s.count(relative)==2 and target.is_file() and target.read_bytes()==raw:
                    report.append((label,"existing exact CSV and bilingual links",actual))
                    continue
                raise ValueError("existing or conflicting placement")
            if target.exists() and target.read_bytes()!=raw:
                raise ValueError("existing different CSV")
            additions = []
            for i,(section,head) in enumerate(zip(wave["sections"],wave["headings"])):
                heads=[head]
                if wave["kind"]=="pses" and i==1:
                    heads.append("<h3>Sondage auprès des fonctionnaires fédéraux, 2011")
                matches=[original.index(x) for x in heads if original.count(x)==1]
                if len(matches)!=1:
                    raise ValueError("unexpected candidate heading")
                a=matches[0]
                end=original.find("</ul>",a)
                if end<0 or end>original.find("</section>",a):
                    raise ValueError("candidate block boundary")
                b=original[a:end+5]
                if b.count(relative)!=1 or "class=\"source\"" not in b:
                    raise ValueError("missing direct download or provenance")
                b=re.sub(r"<li>Destination\s*:.*?</li>","",b,flags=re.S)
                b=b.replace("This table adds a 2011 column to the live survey trend table. It computes no change between years.","This historical table is separate from the more recent survey results. It does not calculate changes between years.")
                b=b.replace("Ce tableau ajoute une colonne 2011 au tableau de tendances de l’enquête du site. Il ne calcule aucune évolution entre les années.","Ce tableau historique est distinct des résultats des sondages plus récents. Il ne calcule aucune évolution entre les années.")
                b=b.replace("The smaller number under each percentage is the number of respondents who answered that question in that department.","The respondent count is the number of people who answered that question in the department.")
                b=b.replace("Le plus petit nombre sous chaque pourcentage est le nombre de répondants qui ont répondu à cette question dans ce ministère.","Le nombre de répondants indique combien de personnes ont répondu à cette question dans le ministère.")
                if wave["kind"]=="fte":
                    # Keep the old CSV bytes and historical period. Do not repeat a stale forecast of when a report will be tabled.
                    b=re.sub(r"<li>2025-26 has no actuals yet:.*?</li>","<li>The source snapshot does not contain actual FTEs for 2025-26. This does not establish whether newer results have since been published.</li>",b,flags=re.S)
                    b=re.sub(r"<li>Les données réelles de 2025-2026.*?</li>","<li>Le fichier source ne contient pas les ETP réels de 2025-2026. Des résultats plus récents peuvent avoir été publiés depuis.</li>",b,flags=re.S)
                b=b.replace('href="'+relative+'"','href="'+relative+'" download')
                if wave["kind"]=="staffing":
                    caption = "Survey of Staffing, 2011 to 2013" if i==0 else "Enquête sur la dotation, 2011 à 2013"
                    b=b.replace("<table>",'<div class="table-scroll" role="region" tabindex="0" aria-label="'+caption+'"><table>',1).replace("</table>","</table></div>",1)
                bodies=re.findall(r"<tbody>.*?</tbody>",b,flags=re.S)
                if sum(len(re.findall(r"<tr(?:\s[^>]*)?>",x)) for x in bodies)!=actual:
                    raise ValueError("HTML and CSV row counts differ")
                link="Official survey source" if i==0 else "Source officielle du sondage"
                if wave["kind"]=="fte":
                    link="Official GC InfoBase sources" if i==0 else "Sources officielles de l’InfoBase du GC"
                b+='\n<p class="source"><a href="'+wave["urls"][i]+'">'+link+'</a>'
                if "urls2" in wave:
                    b+=' · <a href="'+wave["urls2"][i]+'">'+("2018 to 2021 source" if i==0 else "Source de 2018 à 2021")+'</a>'
                b+="</p>\n"
                marker='<section aria-labelledby="'+section+'">'
                if s.count(marker)!=1:
                    raise ValueError("missing or ambiguous section")
                start=s.index(marker); stop=s.index("</section>",start)
                section_text=s[start:stop]
                # Existing relevant tables may already cover the same series; don't add a duplicate.
                headings=re.findall(r"<(?:h[234]|caption)(?:\s[^>]*)?>.*?</(?:h[234]|caption)>",section_text,flags=re.S)
                if any(re.search(patterns[wave["kind"]],heading_text(x)) for x in headings):
                    raise ValueError("possible duplicate series in current page")
                anchor='<div class="section-tools">'
                if section_text.count(anchor)>1:
                    raise ValueError("ambiguous section tools")
                # For a section with no print controls, append just before its closing tag.
                pos=s.index(anchor,start) if section_text.count(anchor)==1 else stop
                additions.append((pos,"\n"+b))
            result=s
            for pos,b in sorted(additions,reverse=True):
                result=result[:pos]+b+result[pos:]
            inverse=result
            for pos,b in additions:
                if inverse.count(b)!=1: raise ValueError("ambiguous insertion")
                inverse=inverse.replace(b,"",1)
            if inverse!=s or result.count(relative)!=2:
                raise ValueError("preservation failed")
            current.write_bytes(result.encode("utf-8"))
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(raw)
            assert target.read_bytes()==raw
            allowed.update([page,csvpath])
            report.append((label,"placed",actual))
        except (ValueError, UnicodeError, FileNotFoundError, subprocess.CalledProcessError) as exc:
            report.append((label,"held: "+str(exc),0))
print(json.dumps(report,ensure_ascii=False,indent=2))
print("Counts:",Counter(x[1].split(":")[0] for x in report))
pathlib.Path("/tmp/gce-historical-placement-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
pathlib.Path("/tmp/gce-historical-allowed.json").write_text(json.dumps(sorted(allowed)))
if not allowed: raise SystemExit("No additional safe placements; see report.")
