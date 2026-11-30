# GC-0129: comparison of a person-supplied workbook with the restored copy (2026-11-30)

A person uploaded `cfppsc_snps09.xlsx` (two byte-identical copies; SHA-256 begins `3648a416fcd74c7e661d`).
Its rows were compared, as a multiset, with the restored per-organization copy recorded in
`assets/restored-datasets.json` (410,280 rows in 78 organization partitions).

Result: the workbook holds exactly the same 410,280 rows as the restored copy, with no row present in one and
missing from the other.

What this does and does not show:

- It confirms the restored copy is complete and unaltered relative to this workbook.
- It is not publisher-level verification. The workbook's metadata shows it was last saved in Excel on Android
  by a named individual, so its chain of custody back to the publisher is unknown.
- The register status of GC-0129 was not changed. The 15 MB workbook is not stored in the repository.
