"""Read-only diagnostics for a stale generated source register."""
import json
from collections import Counter


def index_rows(document):
    rows = document.get("rows")
    if not isinstance(rows, list):
        raise ValueError("rows must be a list")
    result = {}
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str):
            raise ValueError("each row must have a string ID")
        if row["id"] in result:
            raise ValueError("duplicate row ID: " + row["id"])
        result[row["id"]] = row
    return result


def summarize_drift(stored, expected, limit=30):
    """Return a bounded report; do not change either document or classify sources."""
    if stored is None:
        return {"problem": "generated file missing"}
    try:
        previous = json.loads(stored)
        if not isinstance(previous, dict):
            raise ValueError("document must be an object")
        old, new = index_rows(previous), index_rows(expected)
    except (ValueError, TypeError) as exc:
        return {"problem": "cannot compare register structure", "detail": str(exc)}
    changes = []
    fields = Counter()
    absent = object()
    for ident in sorted(old.keys() & new.keys()):
        changed = {}
        for field in sorted(old[ident].keys() | new[ident].keys()):
            before, after = old[ident].get(field, absent), new[ident].get(field, absent)
            if before != after:
                fields[field] += 1
                # Keep the report compact for multi-file datasets; distinguish
                # absent fields from nulls without pretending lists are counts.
                def display(value):
                    if value is absent:
                        return {"missing": True}
                    if isinstance(value, list):
                        return {"items": len(value), "preview": value[:3]}
                    return value
                changed[field] = {"stored": display(before), "expected": display(after)}
        if changed:
            changes.append({"id": ident, "fields": changed})
    top = sorted(k for k in previous.keys() | expected.keys()
                 if k != "rows" and previous.get(k, absent) != expected.get(k, absent))
    added, removed = sorted(new.keys() - old.keys()), sorted(old.keys() - new.keys())
    reordered = list(old) != list(new) and not added and not removed
    return {"changed_rows": len(changes), "fields": dict(sorted(fields.items())),
            "added_rows": len(added), "added_ids": added[:limit],
            "removed_rows": len(removed), "removed_ids": removed[:limit],
            "metadata_fields": top, "row_order_changed": reordered,
            "changed_examples": changes[:limit], "examples_omitted": max(0, len(changes) - limit),
            "formatting_only": not (changes or added or removed or top or reordered)}
