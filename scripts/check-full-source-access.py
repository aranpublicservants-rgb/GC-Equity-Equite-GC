#!/usr/bin/env python3
"""Guard publisher-source completeness claims and the new bilingual access page."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
import re
import json
ROOT = Path(__file__).resolve().parents[1]
page = (ROOT / "source-access.html").read_text(encoding="utf-8")
reports = (ROOT / "reports.html").read_text(encoding="utf-8")
builder = (ROOT / "scripts/build-equity-reports.py").read_text(encoding="utf-8")
sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.links.append(dict(attrs).get("href", ""))
p = Links()
p.feed(page)
# Keep the original 15 publisher URLs and both verified historical methods links.
# Historical partitions also include publisher URLs and hosted, versioned files.
external = [url for url in p.links if url.startswith("https://")]
official = [u for u in external if urlparse(u).hostname in ("www.canada.ca", "open.canada.ca")]
hosted = [u for u in external if u not in official]
# Official source links may appear once in the publisher list and once in the hosted catalogue.
assert len(set(hosted)) == len(hosted), "Duplicate hosted partition route"
documentation_urls = {
    "https://www.canada.ca/content/dam/canada/tbs-sct/migration/psm-fpfm/modernizing-modernisation/pses-saff/data/2014-documentation.xlsx",
    "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-saff/2017/2017_PSES_Supporting_Documentation_Document_reference_SAFF_2017.xlsx",
    "https://open.canada.ca/data/en/dataset/a2f9e2ca-237b-4dda-ba19-d52c84844b54/resource/f93d3fc3-94b7-4902-bbc1-21ebed7f0744",
    "https://open.canada.ca/data/en/dataset/2e4a1eb3-82ba-4a14-a5a3-f40bc11660bf/resource/cd371005-0746-459c-8a8a-cec36b006343",
    "https://open.canada.ca/data/dataset/4301f4bb-1daa-4b50-afab-d1193b5d2284/resource/25076d6a-84c0-48d0-97a9-f9d20ec2a10d",
}
for section_id, count in (("pses-title", 11), ("documentation-title", 5), ("fswep-title", 1)):
    section = re.search(r'<section aria-labelledby="' + section_id + r'">.*?</section>', page, re.S)
    assert section, section_id
    links = Links()
    links.feed(section.group())
    urls = [u for u in links.links if u.startswith("https://")]
    assert len(urls) == count and len(set(urls)) == count, (section_id, len(urls))
    assert all(u in official for u in urls), section_id
    if section_id == "documentation-title":
        assert set(urls) == documentation_urls, "Unexpected survey documentation publisher links"
manifest = json.loads((ROOT / "data/pses-large-manifest.json").read_text(encoding="utf-8"))
sources = [s for d in manifest["datasets"] for s in d["sources"]]
section = re.search(r'<section aria-labelledby="historical-partitions-title">.*?</section>', page, re.S)
assert section, "Partition catalogue missing"
catalogue = Links()
catalogue.feed(section.group())
directories = re.findall(r'data-partition-directory="([^"]+)"', section.group())
assert len(directories) == len(set(directories)) == len(sources), "Partition catalogue coverage"
assert set(directories) == {s["directory"] for s in sources}, "Manifest/catalogue directory mismatch"
for source in sources:
    assert source["url"] in catalogue.links, source["directory"]
    assert sum(p["rows"] for p in source["parts"]) == source["rows"], source["directory"]
    assert "https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/tree/pses-data/pses/" + source["directory"] in catalogue.links, source["directory"]
assert len(set(official)) >= len(sources), "Original publisher URLs missing"
prefixes = (
    "https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/tree/pses-data/pses/",
    "https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/pses-data/pses/",
)
assert hosted and all(u.startswith(prefixes) for u in hosted), "Unexpected external host or partition route"
assert not any("drive.google.com" in u for u in external)
assert all("data-en=" in card and "data-fr=" in card for card in re.findall(r"<li\b[^>]*>.*?</li>", page, re.S))
assert page.count('role="status"') >= 1
assert 'id="source-filter"' in page and 'id="source-clear"' in page
assert 'source-access.html' in sitemap
assert 'href="source-access.html"' in reports
assert 'href="source-access.html"' in builder
assert 'subset-4-sous-ensemble-4_hist.csv' in page
assert "get('dataset')" in page, "Direct links to individual download groups"
catalogue_page = (ROOT / "data-catalogue.html").read_text(encoding="utf-8")
assert "source-access.html?lang=" in catalogue_page and "partitions.get(r.source)" in catalogue_page, "Catalogue must link to matching hosted partitions"
assert 'fswep_depts_ads_referrals_opengov-as-of-november-5-2026-single-tab.csv' in page
assert 'source version mismatch' in (ROOT/'scripts/refresh-fswep-2026-11.py').read_text().lower()
print(f"SOURCE ACCESS: {len(official)} official publisher URLs and {len(hosted)} repository links; bilingual provenance and navigation checks passed")

# Public population scope and recovered-source regression guards.
assert 'value="private"' not in reports
assert all(r.get("scope") != "private" for r in json.loads((ROOT/"assets/equity-reports.json").read_text())["reports"])
added = json.loads((ROOT/"assets/added-sources.json").read_text())
assert not any(p["id"] in {"esdc-wfa-benchmarks", "harassment-violence-occurrences"} for p in added["packages"])
assert "restored=GC-0080" in page and "workbook-browser.html?id=GC-0516" in page
assert "8,750 offices" in page and "not employee language proficiency" in page
assert "encoding:'windows-1252'" in (ROOT/"assets/survey-file-browser.js").read_text()
