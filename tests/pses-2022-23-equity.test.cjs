"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SUMMARY_REL = "data/pses-2022-23-equity-2026-12/pses-2022-23-equity-summary.json";
const FPS_CSV_REL = "data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-fps.csv";
const ORG_CSV_REL = "data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-by-department.csv";

test("PSES 2022-23 equity tables (GC-0061/0062): bilingual integrity, suppression, no 9999 sentinels", () => {
  const sumRaw = fs.readFileSync(path.join(ROOT, SUMMARY_REL), "utf8");
  const fpsCsvRaw = fs.readFileSync(path.join(ROOT, FPS_CSV_REL), "utf8");
  const orgCsvRaw = fs.readFileSync(path.join(ROOT, ORG_CSV_REL), "utf8");

  for (const [name, raw] of [[SUMMARY_REL, sumRaw], [FPS_CSV_REL, fpsCsvRaw], [ORG_CSV_REL, orgCsvRaw]]) {
    assert.ok(!raw.includes("\u2014"), `Em dash found in ${name}`);
    assert.ok(!raw.includes("\ufffd"), `Replacement char U+FFFD found in ${name}`);
    assert.ok(!raw.includes(",9999,"), `Unscrubbed TBS 9999 sentinel found in ${name}`);
    assert.ok(!raw.includes(",9999.0,"), `Unscrubbed TBS 9999.0 sentinel found in ${name}`);
  }

  const data = JSON.parse(sumRaw);
  assert.equal(data.wave, "pses2022ee");
  assert.equal(data.views.pses2022_ee_fps.csvPath, FPS_CSV_REL);
  assert.equal(data.views.pses2022_ee_orgs.csvPath, ORG_CSV_REL);

  for (const [vid, view] of Object.entries(data.views)) {
    assert.ok(view.titleEn && view.titleFr, `${vid} missing bilingual titles`);
    assert.deepEqual(view.sourceIds, ["GC-0061", "GC-0062"], `${vid} sourceIds mismatch`);
    assert.ok(view.rows.length >= 800, `${vid} unexpectedly small: ${view.rows.length}`);
    const valCol = view.barCol;
    for (const r of view.rows) {
      const v = r[valCol];
      if (v !== null) {
        assert.ok(typeof v === "number" && v >= 0 && v <= 100, `Out-of-range pct ${v} in ${vid}`);
      }
    }
  }

  const fpsRows = data.views.pses2022_ee_fps.rows;
  const pubQ57 = fpsRows.find((r) => r[0][0] === "Public Service" && r[1][0].startsWith("Q57:"));
  assert.ok(pubQ57, "Missing Public Service Q57 row");
  assert.equal(pubQ57[3], 11, "Public Service Q57 harassment should be 11%");
  assert.ok(pubQ57[4] >= 180000, `Public Service Q57 response count truncated: ${pubQ57[4]}`);

  assert.ok(fpsCsvRaw.trim().split("\n").length >= 800, "FPS CSV row count too low");
  assert.ok(orgCsvRaw.trim().split("\n").length >= 25000, "Departmental CSV row count too low");

  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, "data/waves-dept-index.json"), "utf8"));
  let mapped = 0;
  for (const entries of Object.values(idx.orgs || {})) {
    if (entries.some(([w, v]) => w === "pses2022ee" && v === "pses2022_ee_orgs")) mapped += 1;
  }
  assert.ok(mapped >= 65, `Expected >= 65 indexed org keys for pses2022ee, got ${mapped}`);
});
