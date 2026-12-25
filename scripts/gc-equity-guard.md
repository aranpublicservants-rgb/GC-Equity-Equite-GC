# GC Equity guard

`gc-equity-guard.mjs` stops a change when a known kind of error comes back. It needs Node 18 or later and no packages.

```
node scripts/gc-equity-guard.mjs --self-test
node scripts/gc-equity-guard.mjs --config scripts/gc-equity-guard.config.json --diff origin/main --baseline-ref origin/main
```

| Check | Rule | What fails |
|---|---|---|
| Paired English and French tables | 10.2 | A count is shown although the English or the French file hides it |
| Same tables, every value | 10.3 | A shown value differs from the source value for the same year and labels |
| Group names | 10.1 | Code matches a group by part of its name (`"non-indigenous"` contains `"indigenous"`) |
| Public text | 10.10 | Added lines put rule numbers, tracker or catalogue IDs, or Google Drive links where visitors see them |
| Page counts | 10.5 | A page loses tables, charts, downloads, more than a tenth of its words, or disappears |

A failed check means the change is not verified. Fix the cause. Do not weaken a check or delete an entry to make it pass.

- A line that is a search box, or not about equity groups, can carry `// guard-ok: <reason>`.
- A page drop that was explained and accepted goes under `acceptedDrops` in the config, with the reason.
- Every new table built from an English and a French file needs an entry under `pairedTables`.

On 2026-12-25 the guard found four counts on the live site that the French file hides: two in the department and sex table (Statistical Survey Operations, 2024) and two in the department and age table (Public Prosecution Service of Canada, 2025, 20 to 24; Office of the Intelligence Commissioner, 2026, total). They stay as they are until the owner approves a fix.
