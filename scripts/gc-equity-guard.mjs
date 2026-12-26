#!/usr/bin/env node
// GC Equity guard: automatic checks that stop a build when a known kind of error comes back.
// Each check enforces one of the GC Equity build rules 10.1 to 10.16 (rule numbers are in the messages).
// Node 18 or later. No packages needed.
//
// Usage:
//   node gc-equity-guard.mjs --config gc-equity-guard.config.json [--root DIR]
//        [--diff BASE_REF]            only scan lines added since BASE_REF (git)
//        [--baseline-ref BASE_REF]    compare page counts with BASE_REF (git)
//        [--baseline-counts FILE]     compare page counts with a saved counts file
//        [--write-counts FILE]        save page counts for the current files
//        [--current-counts FILE]      use counts from a browser test instead of reading HTML (single-page apps)
//        [--report FILE]              save the full result as JSON
//   node gc-equity-guard.mjs --self-test
//
// Exit code 1 means at least one check failed. A failed check means the build is not verified (rule 10.6).

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const RULES = {
  suppression: '10.2 Hide it if either edition hides it',
  provenance: '10.3 The year in the label is the year of the number',
  exactGroup: '10.1 Exact group only',
  requiredTests: '10.1, 10.3 and 10.4 regression tests stay in place',
  content: '10.5 Nothing is lost',
  internal: '10.10 No internal material in public',
  instructionFile: '10.11 Read the current instruction file each session',
};

// ---------- small helpers ----------
function parseArgs(argv) {
  const a = { flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) continue;
    const name = k.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) a.flags[name] = true;
    else { a.flags[name] = next; i++; }
  }
  return a;
}

function readBytes(file) {
  const buf = fs.readFileSync(file);
  return file.endsWith('.gz') ? zlib.gunzipSync(buf) : buf;
}

function decode(buf) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buf).replace(/^\uFEFF/, '');
  }
}

function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const norm = (s) => String(s ?? '').normalize('NFC').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
const normLabel = (s) => norm(s).replace(/ total$/, '');
const isYear = (v) => typeof v === 'string' && /^(19|20)\d{2}(-(\d{2}|\d{4}))?$/.test(v.trim());

function toNumber(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const s = String(raw).replace(/[\s\u00A0\u202F,]/g, '').replace(/%$/, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, exts, out);
    else if (!exts || exts.some((x) => e.name.toLowerCase().endsWith(x))) out.push(p);
  }
  return out;
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 30 });
}

// Lines added since a base ref, per file (relative path -> Set of line numbers)
function addedLines(root, baseRef) {
  const out = new Map();
  const diff = git(root, ['diff', '-U0', '--no-color', `${baseRef}...HEAD`]);
  let file = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) { file = line.slice(4).replace(/^b\//, ''); if (file === '/dev/null') file = null; continue; }
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (m && file) {
      const start = Number(m[1]); const n = m[2] === undefined ? 1 : Number(m[2]);
      if (!out.has(file)) out.set(file, new Set());
      for (let i = 0; i < n; i++) out.get(file).add(start + i);
    }
  }
  return out;
}

// ---------- check 1: paired English and French tables (rules 10.2 and 10.3) ----------
function loadTable(root, rel) {
  const rows = parseCsv(decode(readBytes(path.join(root, rel))));
  return { header: rows[0], rows: rows.slice(1).filter((r) => r.some((c) => c.trim() !== '')) };
}

function learnLabelMaps(en, fr, textCols, yearCol, valueCol, isHidden, seed) {
  const maps = textCols.map(() => new Map());
  textCols.forEach((c, i) => {
    const frLabels = new Set(fr.rows.map((r) => r[c]));
    for (const r of en.rows) if (frLabels.has(r[c])) maps[i].set(r[c], r[c]); // same label in both editions
    if (seed && seed[i]) for (const [k, v] of seed[i]) if (frLabels.has(v)) maps[i].set(k, v);
  });
  const byYearValue = new Map();
  for (const r of fr.rows) {
    if (isHidden(r[valueCol])) continue;
    const key = r[yearCol] + '|' + norm(r[valueCol]);
    if (!byYearValue.has(key)) byYearValue.set(key, []);
    byYearValue.get(key).push(r);
  }
  for (let pass = 0; pass < 4; pass++) {
    const votes = textCols.map(() => new Map());
    for (const r of en.rows) {
      if (isHidden(r[valueCol])) continue;
      const cands = (byYearValue.get(r[yearCol] + '|' + norm(r[valueCol])) || []).filter((f) =>
        textCols.every((c, i) => !maps[i].has(r[c]) || maps[i].get(r[c]) === f[c]));
      if (cands.length !== 1) continue;
      textCols.forEach((c, i) => {
        if (maps[i].has(r[c])) return;
        const v = votes[i];
        if (!v.has(r[c])) v.set(r[c], new Map());
        const m = v.get(r[c]); m.set(cands[0][c], (m.get(cands[0][c]) || 0) + 1);
      });
    }
    let added = 0;
    votes.forEach((v, i) => {
      for (const [k, m] of v) {
        const best = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
        if (best) { maps[i].set(k, best[0]); added++; }
      }
    });
    if (!added) break;
  }
  return maps;
}

function nameListSeed(root, spec, textCols, header) {
  if (!spec) return null;
  const data = JSON.parse(fs.readFileSync(path.join(root, spec.file), 'utf8'));
  const list = spec.arrayPath ? spec.arrayPath.split('.').reduce((o, k) => o?.[k], data) : data;
  const map = new Map();
  for (const o of list || []) {
    const fr = o[spec.fr || 'fr']; if (!fr) continue;
    for (const en of [o[spec.en || 'en'], ...(o[spec.aliases || 'aliases'] || [])]) if (en) map.set(en, fr);
  }
  return textCols.map((c) => (spec.columns ? spec.columns.includes(header[c]) : /department|organization|organisation|agency/i.test(header[c])) ? map : null);
}

function outputRows(root, spec) {
  const data = JSON.parse(decode(readBytes(path.join(root, spec.file))));
  let node = data;
  if (spec.path) for (const k of spec.path.split('.')) node = node?.[k];
  if (node === undefined) throw new Error(`${spec.file}: path ${spec.path} not found`);
  const rows = [];
  const walk = (n) => {
    if (Array.isArray(n)) {
      const flat = n.every((x) => x === null || typeof x !== 'object' || (Array.isArray(x) && x.every((y) => y === null || typeof y !== 'object')));
      if (flat && n.some((x) => isYear(String(x)))) { rows.push(n); return; }
      n.forEach(walk);
    } else if (n && typeof n === 'object') Object.values(n).forEach(walk);
  };
  walk(node);
  const index = new Map();
  for (const r of rows) {
    const year = String(r.find((x) => isYear(String(x))));
    const labels = []; const numbers = [];
    let yearSeen = false;
    for (const x of r) {
      if (!yearSeen && String(x) === year) { yearSeen = true; continue; }
      if (Array.isArray(x)) { if (x[0] != null) labels.push(normLabel(x[0])); }
      else if (typeof x === 'number') numbers.push(x);
      else if (x === null) numbers.push(null);
      else if (typeof x === 'string') { const n = toNumber(x); if (n !== null && spec.numbersAsText) numbers.push(n); else labels.push(normLabel(x)); }
    }
    const key = year + '|' + labels.sort().join('|');
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(numbers);
  }
  return index;
}

function checkPairedTables(root, cfg, res) {
  for (const p of cfg.pairedTables || []) {
    const markers = new Set((p.hiddenMarkers || cfg.hiddenMarkers || ['*', 'x', 'X', '..', '...', 'F', '<20', 'suppressed', 'supprimé']).map((m) => m.trim()));
    const isHidden = (v) => markers.has(String(v ?? '').trim());
    let en, fr;
    try { en = loadTable(root, p.en); fr = loadTable(root, p.fr); }
    catch (e) { res.fail('suppression', `${p.name}: cannot read the source files (${e.message})`); continue; }
    const width = en.header.length;
    const yearCol = p.yearCol ?? 0;
    const valueCol = p.valueCol ?? width - 1;
    const textCols = [...Array(width).keys()].filter((c) => c !== yearCol && c !== valueCol);
    const seed = nameListSeed(root, p.nameList, textCols, en.header);
    const maps = learnLabelMaps(en, fr, textCols, yearCol, valueCol, isHidden, seed);
    const frIndex = new Map();
    for (const r of fr.rows) frIndex.set([r[yearCol], ...textCols.map((c) => r[c])].join('\u0001'), r);
    let out = null;
    try { out = p.output ? outputRows(root, p.output) : null; }
    catch (e) { res.fail('suppression', `${p.name}: cannot read the output (${e.message})`); continue; }
    const stats = { enHidden: 0, frHidden: 0, hiddenEither: 0, unpaired: 0, conflicts: 0, compared: 0, notShown: 0 };
    const unpairedLabels = new Set();
    const problems = [];
    for (const r of en.rows) {
      const enHid = isHidden(r[valueCol]);
      if (enHid) stats.enHidden++;
      const mapped = textCols.map((c, i) => maps[i].get(r[c]));
      if (mapped.some((m) => m === undefined)) {
        stats.unpaired++; textCols.forEach((c, i) => { if (mapped[i] === undefined) unpairedLabels.add(r[c]); });
        continue;
      }
      const f = frIndex.get([r[yearCol], ...mapped].join('\u0001'));
      if (!f) { stats.unpaired++; continue; }
      const frHid = isHidden(f[valueCol]);
      if (frHid) stats.frHidden++;
      const hidden = enHid || frHid;
      if (hidden) stats.hiddenEither++;
      const enNum = toNumber(r[valueCol]); const frNum = toNumber(f[valueCol]);
      if (!hidden && enNum !== null && frNum !== null && enNum !== frNum) stats.conflicts++;
      if (!out) continue;
      const key = String(r[yearCol]).trim() + '|' + textCols.map((c) => normLabel(r[c])).sort().join('|');
      const shown = out.get(key);
      if (!shown) { stats.notShown++; continue; }
      stats.compared++;
      const values = shown.flat().filter((v) => v !== undefined);
      const label = `${r[yearCol]}, ${textCols.map((c) => r[c]).join(', ')}`;
      if (hidden) {
        const leaked = values.filter((v) => v !== null);
        if (leaked.length) problems.push({ kind: 'hidden value shown', label, shown: leaked[0], en: r[valueCol], fr: f[valueCol] });
      } else if (enNum !== null && frNum !== null && enNum === frNum && values.some((v) => v !== null && v !== enNum)) {
        problems.push({ kind: 'value differs from the source for this year', label, shown: values[0], en: r[valueCol], fr: f[valueCol] });
      }
    }
    const summary = `${p.name}: ${en.rows.length} English rows; hidden ${stats.enHidden} in English, ${stats.frHidden} in French (paired rows), ${stats.hiddenEither} hidden in either; ${stats.compared} rows checked in the output`;
    if (stats.unpaired) res.warn('suppression', `${p.name}: ${stats.unpaired} English rows could not be paired with a French row (${unpairedLabels.size} labels), so they were not compared. Add a name list to the config to pair them.`);
    if (stats.conflicts) res.warn('suppression', `${p.name}: ${stats.conflicts} rows publish different numbers in English and French. Rule 10.12: show as published, add a note, hold dependent charts.`);
    const hiddenShown = problems.filter((x) => x.kind === 'hidden value shown');
    const differs = problems.filter((x) => x.kind !== 'hidden value shown');
    if (hiddenShown.length) res.fail('suppression', `${summary}. ${hiddenShown.length} values are shown although an edition hides them:`, hiddenShown.slice(0, 50).map((x) => `${x.label}: shows ${x.shown}; English ${x.en}, French ${x.fr}`));
    else res.pass('suppression', summary);
    if (differs.length) res.fail('provenance', `${p.name}: ${differs.length} values in the output differ from the source value for the same year and labels:`, differs.slice(0, 50).map((x) => `${x.label}: shows ${x.shown}; source ${x.en}`));
    else if (out) res.pass('provenance', `${p.name}: every compared value matches the source for its own year`);
  }
}

// ---------- check 2: partial matching of group names (rule 10.1) ----------
const GROUP_WORDS = /group|match(er|key)s?\b|demograph|subgroup|equity|black|indigenous|racial|disab|women|woman|first nations|métis|metis|inuit|2slgbt|asian|filipino/i;
const PARTIAL = [
  /\.toLowerCase\(\)\)?\s*\.\s*(includes|indexOf|startsWith|endsWith|search)\s*\(/,
  /\.(includes|indexOf|startsWith|endsWith)\s*\([^()]*\.toLowerCase\(\)\s*\)/,
  /\b(low|lower|lc|normalized|norm)\w*\s*\.\s*(includes|indexOf)\s*\(/,
];
function checkExactGroup(root, cfg, res, added) {
  const dirs = cfg.codeDirs || ['src', 'assets', 'scripts'];
  const exts = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];
  const hits = [];
  for (const d of dirs) for (const file of walkFiles(path.join(root, d), exts)) {
    if (/\.(test|spec)\.|gc-equity-guard/.test(file) || /\.min\.js$/.test(file)) continue;
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (added && !added.has(rel)) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (added && !added.get(rel).has(i + 1)) return;
      if (line.length > 2000 || /guard-ok:/.test(line)) return;
      if (!PARTIAL.some((re) => re.test(line))) return;
      if (!GROUP_WORDS.test(line)) return;
      hits.push(`${rel}:${i + 1}: ${line.trim().slice(0, 160)}`);
    });
  }
  if (hits.length) res.fail('exactGroup', `${hits.length} places match group names by part of the name. "Non-Indigenous" contains "indigenous". Compare the whole name instead, or add "// guard-ok: <reason>" if the line is a search box or is not about groups:`, hits.slice(0, 80));
  else res.pass('exactGroup', `no partial matching of group names in ${added ? 'the added lines' : dirs.join(', ')}`);
}

// ---------- check 3: regression tests stay in place ----------
function checkRequiredTests(root, cfg, res) {
  for (const t of cfg.requiredTests || []) {
    const f = path.join(root, t.file);
    if (!fs.existsSync(f)) { res.fail('requiredTests', `${t.file} is missing (${t.why})`); continue; }
    const text = fs.readFileSync(f, 'utf8');
    const missing = (t.mustContain || []).filter((s) => !text.includes(s));
    if (missing.length) res.fail('requiredTests', `${t.file} no longer contains: ${missing.map((s) => `"${s}"`).join(', ')} (${t.why})`);
    else res.pass('requiredTests', `${t.file} is in place (${t.why})`);
  }
}

// ---------- check 4: pages keep their tables, charts and downloads (rule 10.5) ----------
function countHtml(html) {
  const body = html.replace(/<!--[\s\S]*?-->/g, '');
  const tables = (body.match(/<table\b/gi) || []).length;
  const charts = (body.match(/<canvas\b/gi) || []).length + (body.match(/\sdata-chart(-[\w-]+)?=/gi) || []).length
    + (body.match(/<svg\b[^>]*\brole=["']img["']/gi) || []).length;
  const downloads = (body.match(/<a\b[^>]*\bhref=["'][^"']+\.(csv|xlsx?|json|zip|pdf|docx|pptx)(\.gz)?(["'?#])/gi) || []).length
    + (body.match(/<a\b(?![^>]*\.(csv|xlsx?|json|zip|pdf|docx|pptx))[^>]*\sdownload\b/gi) || []).length;
  const text = body.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');
  const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
  return { tables, charts, downloads, words };
}

function pageCounts(root, cfg, ref) {
  const dirs = cfg.pageDirs || ['.'];
  const counts = {};
  if (ref) {
    const files = git(root, ['ls-tree', '-r', '--name-only', ref]).split('\n').filter((f) => /\.html?$/i.test(f) && dirs.some((d) => d === '.' || f.startsWith(d + '/')));
    for (const f of files) {
      if (/(^|\/)(node_modules|tests?|fixtures?)\//.test(f)) continue;
      counts[f] = countHtml(git(root, ['show', `${ref}:${f}`]));
    }
  } else {
    for (const d of dirs) for (const file of walkFiles(path.join(root, d), ['.html', '.htm'])) {
      const rel = path.relative(root, file).split(path.sep).join('/');
      if (/(^|\/)(node_modules|tests?|fixtures?)\//.test(rel)) continue;
      counts[rel] = countHtml(fs.readFileSync(file, 'utf8'));
    }
  }
  return counts;
}

function checkContent(root, cfg, res, baseline, current) {
  const accepted = new Map((cfg.acceptedDrops || []).map((a) => [a.page, a]));
  const drops = []; const small = [];
  for (const [page, b] of Object.entries(baseline)) {
    const c = current[page];
    if (accepted.has(page)) continue;
    if (!c) { drops.push(`${page}: page removed (it had ${b.tables} tables, ${b.charts} charts, ${b.downloads} downloads)`); continue; }
    const lost = ['tables', 'charts', 'downloads'].filter((k) => c[k] < b[k]).map((k) => `${k} ${b[k]} to ${c[k]}`);
    if (b.words > 0 && c.words < b.words * 0.9) lost.push(`words ${b.words} to ${c.words}`);
    else if (c.words < b.words) small.push(`${page}: words ${b.words} to ${c.words}`);
    if (lost.length) drops.push(`${page}: ${lost.join(', ')}`);
  }
  const n = Object.keys(baseline).length;
  if (drops.length) res.fail('content', `${drops.length} of ${n} pages lost content. Explain and accept each drop in the master tracking sheet, then list it under acceptedDrops:`, drops.slice(0, 80));
  else res.pass('content', `${n} pages compared; no page lost tables, charts, downloads or more than a tenth of its words`);
  if (small.length) res.warn('content', `${small.length} pages have slightly fewer words. Check that nothing was dropped:`, small.slice(0, 20));
}

// ---------- check 5: no internal material in public files (rule 10.10) ----------
const INTERNAL_TEXT = [
  [/\((Rule|Règle|Regle) \d+\)/, 'rule number'],
  [/\bCLAUDE-[A-Z0-9-]{3,}/, 'tracker entry ID'],
  [/\bPR #\d+/, 'pull request number'],
  [/\bGCE-(TREND|LINK|LIVE|TBS|PSC|REL|PRODUCT)-[A-Z0-9-]+/, 'catalogue ID'],
  [/\bGC-0\d{3}\b/, 'catalogue ID'],
  [/\bHUB-(LAUNCH|REVIEW)-\d{8}/, 'tracker task ID'],
  [/\b(quarantine|sandbox|ingest(ion)? gate)\b/i, 'internal status word'],
];
const PRIVATE_URL = /https?:\/\/(docs|drive)\.google\.com\/[^\s"'<>)]+/;
const PRIVATE_FILE = /(READ[ _-]?FIRST|MASTER[ _-]?TRACKING|\.aistudio|hub-instructions|instructions-for-hub|AI-Studio-(corrections|next-prompt|outstanding))/i;

function visibleText(file, text) {
  if (/\.html?$/i.test(file)) return text.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
  if (/\.(tsx|jsx)$/i.test(file)) {
    const parts = [];
    for (const m of text.matchAll(/>([^<>{}]*[A-Za-zÀ-ÿ][^<>{}]*)</g)) parts.push(m[1]);
    for (const m of text.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.){12,})\1/g)) if (/\s\S+\s\S+/.test(m[2])) parts.push(m[2]);
    return parts.join('\n');
  }
  return '';
}

function checkInternal(root, cfg, res, added) {
  const pub = cfg.publicDirs || ['public', 'dist'];
  const uiDirs = cfg.uiDirs || ['src'];
  const findings = [];
  for (const d of pub) for (const file of walkFiles(path.join(root, d))) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (added && !added.has(rel)) continue;
    if (PRIVATE_FILE.test(path.basename(file))) findings.push(`${rel}: private working file in a public folder`);
    if (!/\.(html?|json|js|css|txt|csv|md|xml|svg)$/i.test(file)) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (added && !added.get(rel).has(i + 1)) return;
      const m = PRIVATE_URL.exec(line);
      if (m && !/guard-ok:/.test(line)) findings.push(`${rel}:${i + 1}: Google Drive or Docs address ${m[0].slice(0, 80)}`);
    });
  }
  const textFiles = [];
  for (const d of [...uiDirs, ...pub]) textFiles.push(...walkFiles(path.join(root, d), ['.tsx', '.jsx', '.html', '.htm']));
  for (const file of [...new Set(textFiles)]) {
    if (/\.(test|spec)\./.test(file)) continue;
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (added && !added.has(rel)) continue;
    const src = fs.readFileSync(file, 'utf8');
    const lines = src.split('\n');
    lines.forEach((line, i) => {
      if (added && !added.get(rel).has(i + 1)) return;
      if (/guard-ok:/.test(line)) return;
      const vis = visibleText(file, line);
      if (!vis) return;
      for (const [re, what] of INTERNAL_TEXT) {
        const m = re.exec(vis);
        if (m) { findings.push(`${rel}:${i + 1}: ${what} "${m[0]}" in text a visitor sees`); break; }
      }
    });
  }
  if (findings.length) res.fail('internal', `${findings.length} pieces of internal material would reach the public site:`, findings.slice(0, 80));
  else res.pass('internal', `no private files, Drive addresses or internal IDs found in ${added ? 'the added lines' : [...pub, ...uiDirs].join(', ')}`);
}

// ---------- check 6: no instruction file written into code (rule 10.11) ----------
function checkInstructionFile(root, cfg, res) {
  const ids = cfg.instructionFileIds || [];
  const dirs = cfg.codeDirs || ['src', 'scripts'];
  const hits = [];
  for (const d of dirs) for (const file of walkFiles(path.join(root, d), ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.py', '.sh'])) {
    if (/gc-equity-guard/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const id of ids) if (text.includes(id)) hits.push(`${path.relative(root, file)}: names ${id.length > 40 ? 'the SHA-256 ' : 'the Drive file '}${id.slice(0, 16)}...`);
  }
  if (hits.length) res.fail('instructionFile', `${hits.length} files write an instruction file's ID or SHA-256 into code. Read them from AI STUDIO RULES row 75 instead:`, hits);
  else if (ids.length) res.pass('instructionFile', 'no instruction file ID or SHA-256 written into code');
}

// ---------- runner ----------
function makeResult() {
  const items = [];
  const add = (status) => (check, message, details = []) => items.push({ status, check, rule: RULES[check], message, details });
  return { items, pass: add('PASS'), warn: add('WARN'), fail: add('FAIL') };
}

function run(root, cfg, flags) {
  const res = makeResult();
  const added = flags.diff ? addedLines(root, flags.diff) : null;
  const want = (k) => !cfg.checks || cfg.checks.includes(k);
  if (want('pairedTables')) checkPairedTables(root, cfg, res);
  if (want('exactGroup')) checkExactGroup(root, cfg, res, added);
  if (want('requiredTests')) checkRequiredTests(root, cfg, res);
  if (want('internal')) checkInternal(root, cfg, res, added);
  if (want('instructionFile')) checkInstructionFile(root, cfg, res);
  if (want('content') && (flags['baseline-ref'] || flags['baseline-counts'] || flags['write-counts'])) {
    const current = flags['current-counts'] ? JSON.parse(fs.readFileSync(flags['current-counts'], 'utf8')) : pageCounts(root, cfg, null);
    if (flags['write-counts']) fs.writeFileSync(flags['write-counts'], JSON.stringify(current, null, 1));
    const baseline = flags['baseline-ref'] ? pageCounts(root, cfg, flags['baseline-ref'])
      : flags['baseline-counts'] ? JSON.parse(fs.readFileSync(flags['baseline-counts'], 'utf8')) : null;
    if (baseline) checkContent(root, cfg, res, baseline, current);
  }
  return res;
}

function print(res) {
  for (const it of res.items) {
    console.log(`${it.status}  [${it.rule}] ${it.message}`);
    for (const d of it.details) console.log(`        ${d}`);
  }
  const f = res.items.filter((i) => i.status === 'FAIL').length;
  const w = res.items.filter((i) => i.status === 'WARN').length;
  console.log(`\nGC Equity guard: ${f} failed, ${w} warnings, ${res.items.length - f - w} passed.`);
  console.log(f ? 'NOT VERIFIED. Fix every FAIL before calling this build verified (rule 10.6).' : 'All checks passed. Pages still need the browser test in rule 10.6 before anyone writes "verified".');
  return f;
}

// ---------- self-test with small made-up files ----------
function selfTest() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-guard-'));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  w('src/en.csv', 'Year,Department,Sex,Count\n2024,Alpha Agency,Men,120\n2024,Alpha Agency,Women,95\n2024,Beta Board,Men,14\n2024,Beta Board,Women,*\n2023,Alpha Agency,Men,118\n2023,Beta Board,Women,9\n');
  w('src/fr.csv', 'Année,Ministère,Sexe,Nombre\n2024,Agence Alpha,Hommes,120\n2024,Agence Alpha,Femmes,95\n2024,Conseil Bêta,Hommes,*\n2024,Conseil Bêta,Femmes,*\n2023,Agence Alpha,Hommes,118\n2023,Conseil Bêta,Femmes,9\n');
  const rowsBad = [['2024', ['Alpha Agency', 'Agence Alpha'], ['Men', 'Hommes'], 120], ['2024', ['Alpha Agency', 'Agence Alpha'], ['Women', 'Femmes'], 95],
    ['2024', ['Beta Board', 'Conseil Bêta'], ['Men', 'Hommes'], 14], ['2024', ['Beta Board', 'Conseil Bêta'], ['Women', 'Femmes'], null],
    ['2024', ['Alpha Agency', 'Agence Alpha'], ['Men', 'Hommes'], 118], ['2023', ['Beta Board', 'Conseil Bêta'], ['Women', 'Femmes'], 9]];
  w('out/bad.json', JSON.stringify({ views: { t: { rows: rowsBad } } }));
  const rowsGood = JSON.parse(JSON.stringify(rowsBad)); rowsGood[2][3] = null; rowsGood[4][0] = '2023';
  w('out/good.json', JSON.stringify({ views: { t: { rows: rowsGood } } }));
  w('src/pages/Bad.tsx', "const m = group.keys.some((k) => label.toLowerCase().includes(k.toLowerCase()));\nexport const F = () => <p>Open licences (Rule 94)</p>;\n");
  w('src/pages/Good.tsx', "const m = group.keys.some((k) => label.trim().toLowerCase() === k.toLowerCase());\nconst s = orgs.filter((o) => o.name.toLowerCase().includes(query)); // search box\nexport const F = () => <p>Open licences</p>;\n");
  w('public/notes/00 - READ FIRST.txt', 'x');
  w('scripts/refresh.mjs', "const INSTR = '1aaaaInstructionFileIdForTest00000';\n");
  w('pages/a.html', '<table></table><table></table><canvas></canvas><a href="x.csv">csv</a><p>one two three four five</p>');
  const base = { 'pages/a.html': { tables: 3, charts: 1, downloads: 1, words: 6 }, 'pages/b.html': { tables: 1, charts: 0, downloads: 0, words: 3 } };
  const cases = [];
  const expect = (name, cfg, check, status, flags = {}) => {
    const r = run(dir, cfg, flags);
    const got = r.items.filter((i) => i.check === check).map((i) => i.status);
    const ok = status === 'FAIL' ? got.includes('FAIL') : got.length > 0 && !got.includes('FAIL');
    cases.push([ok, name]);
  };
  const pair = (out) => ({ checks: ['pairedTables'], pairedTables: [{ name: 't', en: 'src/en.csv', fr: 'src/fr.csv', output: { file: out, path: 'views.t.rows' } }] });
  expect('a count hidden only in French is caught', pair('out/bad.json'), 'suppression', 'FAIL');
  expect('a 2023 number labelled 2024 is caught', pair('out/bad.json'), 'provenance', 'FAIL');
  expect('the corrected table passes', pair('out/good.json'), 'suppression', 'PASS');
  expect('the corrected table passes the year check', pair('out/good.json'), 'provenance', 'PASS');
  expect('partial group matching is caught', { checks: ['exactGroup'], codeDirs: ['src/pages'] }, 'exactGroup', 'FAIL');
  fs.renameSync(path.join(dir, 'src/pages/Bad.tsx'), path.join(dir, 'Bad.tsx.off'));
  expect('exact matching and a search box pass', { checks: ['exactGroup'], codeDirs: ['src/pages'] }, 'exactGroup', 'PASS');
  fs.renameSync(path.join(dir, 'Bad.tsx.off'), path.join(dir, 'src/pages/Bad.tsx'));
  expect('"(Rule 94)" and a READ FIRST copy are caught', { checks: ['internal'], publicDirs: ['public'], uiDirs: ['src/pages'] }, 'internal', 'FAIL');
  expect('an instruction file ID in code is caught', { checks: ['instructionFile'], codeDirs: ['scripts'], instructionFileIds: ['1aaaaInstructionFileIdForTest00000'] }, 'instructionFile', 'FAIL');
  expect('a missing regression test is caught', { checks: ['requiredTests'], requiredTests: [{ file: 'src/utils/groupMatching.test.ts', mustContain: ['x'], why: 'rule 10.1' }] }, 'requiredTests', 'FAIL');
  fs.writeFileSync(path.join(dir, 'base.json'), JSON.stringify(base));
  expect('a page that lost a table or was removed is caught', { checks: ['content'], pageDirs: ['pages'] }, 'content', 'FAIL', { 'baseline-counts': path.join(dir, 'base.json') });
  fs.writeFileSync(path.join(dir, 'base.json'), JSON.stringify({ 'pages/a.html': { tables: 2, charts: 1, downloads: 1, words: 6 } }));
  expect('a page that kept everything passes', { checks: ['content'], pageDirs: ['pages'] }, 'content', 'PASS', { 'baseline-counts': path.join(dir, 'base.json') });
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [ok, name] of cases) console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`);
  const bad = cases.filter((c) => !c[0]).length;
  console.log(`\nSelf-test: ${cases.length - bad} of ${cases.length} passed.`);
  return bad;
}

// ---------- main ----------
const { flags } = parseArgs(process.argv.slice(2));
if (flags['self-test']) process.exit(selfTest() ? 1 : 0);
const root = path.resolve(flags.root || '.');
const cfgFile = flags.config || path.join(root, 'gc-equity-guard.config.json');
if (!fs.existsSync(cfgFile)) { console.error(`No config file: ${cfgFile}`); process.exit(2); }
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
const res = run(root, cfg, flags);
const failed = print(res);
if (flags.report) fs.writeFileSync(flags.report, JSON.stringify(res.items, null, 1));
process.exit(failed ? 1 : 0);
