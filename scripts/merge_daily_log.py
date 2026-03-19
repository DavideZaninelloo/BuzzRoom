#!/usr/bin/env python3
"""
merge_daily_log.py — Merge today's micro-logs into a single daily log.

Usage:
    python scripts/merge_daily_log.py [--date YYYY-MM-DD] [--base-dir PATH]

Reads all .md files from logs/micro/YYYY-MM-DD/ and writes a merged
daily log to logs/daily/YYYY-MM-DD.md.
"""
from __future__ import annotations

import argparse
import re
import sys
from datetime import date, datetime
from pathlib import Path
from typing import Dict, List, Optional


# ---------------------------------------------------------------------------
# Section names (matches the template in LOG_MICRO.md)
# ---------------------------------------------------------------------------

SECTIONS = [
    "REAL_ACTIONS",
    "OUTPUTS",
    "DECISIONS",
    "PROBLEMS",
    "LEARNINGS",
    "NEXT_STEPS",
    "CONTENT_SEEDS",
]

# Headings used in the micro-log template (## SECTION_NAME)
SECTION_PATTERN = re.compile(
    r"^##\s+(" + "|".join(SECTIONS) + r")\s*$",
    re.MULTILINE,
)

# Evidence block — everything between "## Evidence" and the next "##" heading
EVIDENCE_PATTERN = re.compile(r"^##\s+Evidence\s*$", re.MULTILINE)

# Header metadata lines
META_PATTERN = re.compile(r"^\s*-\s+\*\*(?P<key>[^*:]+):\*\*\s+(?P<value>.+)$")


# ---------------------------------------------------------------------------
# Parsing
# ---------------------------------------------------------------------------

def parse_metadata(content: str) -> dict[str, str]:
    """Extract header metadata (Tool, Slug, Repo, Branch) from a micro-log."""
    meta: dict[str, str] = {}
    for line in content.splitlines():
        m = META_PATTERN.match(line)
        if m:
            key = m.group("key").strip().lower()
            value = m.group("value").strip()
            meta[key] = value
        # Stop once we hit the first horizontal rule or evidence section
        if line.strip() in ("---",) and meta:
            break
    return meta


def _extract_section_body(content: str, section_name: str) -> list[str]:
    """
    Return non-empty, non-placeholder bullet lines from a named section.

    Stops at the next ## heading or end of file.
    """
    pattern = re.compile(
        r"^##\s+" + re.escape(section_name) + r"\s*$",
        re.MULTILINE,
    )
    m = pattern.search(content)
    if not m:
        return []

    start = m.end()
    # Find next ## heading
    next_heading = re.search(r"^##\s+", content[start:], re.MULTILINE)
    body = content[start: start + next_heading.start()] if next_heading else content[start:]

    lines = []
    for line in body.splitlines():
        stripped = line.strip()
        # Skip empty, comment, and placeholder lines
        if not stripped:
            continue
        if stripped.startswith("<!--") or stripped.endswith("-->"):
            continue
        if stripped.lower() in ("todo", "n/a", "unknown", "- todo", "- n/a", "- unknown"):
            continue
        if re.match(r"^-\s+(TODO|n/a|unknown)$", stripped, re.IGNORECASE):
            continue
        lines.append(stripped)

    return lines


def parse_micro_log(path: Path) -> dict:
    """Parse a micro-log file into structured data."""
    content = path.read_text(encoding="utf-8")
    meta = parse_metadata(content)

    sections: dict[str, list[str]] = {}
    for section in SECTIONS:
        sections[section] = _extract_section_body(content, section)

    return {
        "path": str(path),
        "meta": meta,
        "sections": sections,
    }


# ---------------------------------------------------------------------------
# Merging
# ---------------------------------------------------------------------------

def deduplicate(items: list[str]) -> list[str]:
    """Remove case-insensitive exact duplicates, preserving first occurrence."""
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        key = item.strip().lower()
        if key not in seen:
            seen.add(key)
            result.append(item)
    return result


def merge_section(logs: list[dict], section: str) -> list[str]:
    """Merge a section across all logs, deduplicating."""
    all_items: list[str] = []
    for log in logs:
        all_items.extend(log["sections"].get(section, []))
    return deduplicate(all_items)


def collect_meta_values(logs: list[dict], key: str) -> list[str]:
    values = [lg["meta"].get(key, "unknown") for lg in logs]
    return deduplicate([v for v in values if v and v != "unknown"])


# ---------------------------------------------------------------------------
# Rendering
# ---------------------------------------------------------------------------

def render_bullets(items: list[str]) -> str:
    if not items:
        return "- n/a"
    # Items that already start with "- " are kept; bare lines get a bullet
    out = []
    for item in items:
        out.append(item if item.startswith("-") else f"- {item}")
    return "\n".join(out)


def render_daily_log(date_str: str, logs: list[dict]) -> str:
    repos    = ", ".join(collect_meta_values(logs, "repo")) or "unknown"
    branches = ", ".join(collect_meta_values(logs, "branch")) or "unknown"
    count    = len(logs)
    sources  = "\n".join(f"- {lg['path']}" for lg in logs)

    sections_rendered: dict[str, str] = {}
    for section in SECTIONS:
        merged = merge_section(logs, section)
        sections_rendered[section] = render_bullets(merged)

    return f"""# Daily Log — {date_str}

- **Repos:** {repos}
- **Branches:** {branches}
- **Micro-logs merged:** {count} file{"s" if count != 1 else ""}

---

## 1. REAL_ACTIONS

{sections_rendered["REAL_ACTIONS"]}

---

## 2. OUTPUTS

{sections_rendered["OUTPUTS"]}

---

## 3. DECISIONS

{sections_rendered["DECISIONS"]}

---

## 4. PROBLEMS

{sections_rendered["PROBLEMS"]}

---

## 5. LEARNINGS

{sections_rendered["LEARNINGS"]}

---

## 6. NEXT STEPS

{sections_rendered["NEXT_STEPS"]}

---

## 7. CONTENT SEEDS

{sections_rendered["CONTENT_SEEDS"]}

---

## Sources

{sources}
"""


# ---------------------------------------------------------------------------
# Main logic
# ---------------------------------------------------------------------------

def merge_daily_log(date_str: str, base_dir: Path | None = None) -> Path:
    """
    Read micro-logs for date_str and write merged daily log.

    Returns the path to the written daily log.
    """
    root = base_dir or Path.cwd()
    micro_dir = root / "logs" / "micro" / date_str

    if not micro_dir.exists():
        print(
            f"No micro-logs found for {date_str}. "
            f"Directory does not exist: {micro_dir}",
            file=sys.stderr,
        )
        sys.exit(1)

    log_files = sorted(micro_dir.glob("*.md"))
    if not log_files:
        print(f"No .md files in {micro_dir}.", file=sys.stderr)
        sys.exit(1)

    logs = [parse_micro_log(f) for f in log_files]
    content = render_daily_log(date_str, logs)

    out_dir = root / "logs" / "daily"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{date_str}.md"
    out_path.write_text(content, encoding="utf-8")

    return out_path


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Merge today's micro-logs into a daily log.")
    parser.add_argument(
        "--date",
        default=date.today().strftime("%Y-%m-%d"),
        help="Date to merge (YYYY-MM-DD). Defaults to today.",
    )
    parser.add_argument(
        "--base-dir",
        default=None,
        help="Repo root override (default: cwd).",
    )
    args = parser.parse_args()

    base_dir = Path(args.base_dir) if args.base_dir else None
    out_path = merge_daily_log(date_str=args.date, base_dir=base_dir)
    print(f"Daily log written: {out_path}")
    sys.exit(0)


if __name__ == "__main__":
    main()
