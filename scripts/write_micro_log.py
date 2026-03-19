#!/usr/bin/env python3
"""
write_micro_log.py — Create a new append-only micro-log file.

Usage:
    python scripts/write_micro_log.py --tool nextjs --slug auth-flow-refactor

The script gathers git evidence automatically, then writes a prefilled
template to logs/micro/YYYY-MM-DD/YYYY-MM-DD_HH-mm_<tool>_<slug>.md

All sections are left as placeholders for the user/AI to fill in.
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from typing import Optional


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def run(cmd: list[str]) -> str:
    """Run a shell command and return stdout. Returns error string on failure."""
    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=10,
        )
        return result.stdout.strip() if result.returncode == 0 else f"[error: {result.stderr.strip()}]"
    except Exception as exc:
        return f"[error: {exc}]"


def gather_evidence() -> dict[str, str]:
    return {
        "toplevel": run(["git", "rev-parse", "--show-toplevel"]),
        "branch":   run(["git", "branch", "--show-current"]),
        "status":   run(["git", "status", "--porcelain"]) or "(clean)",
        "diff_stat": run(["git", "diff", "--stat"]) or "(no diff)",
        "log":      run(["git", "log", "-n", "10", "--oneline"]) or "(no commits)",
    }


def repo_name(toplevel: str) -> str:
    if toplevel.startswith("[error"):
        return "unknown"
    return Path(toplevel).name


def build_filename(date_str: str, time_str: str, tool: str, slug: str) -> str:
    return f"{date_str}_{time_str}_{tool}_{slug}.md"


def build_content(
    date_str: str,
    time_str: str,
    tool: str,
    slug: str,
    evidence: dict[str, str],
) -> str:
    repo = repo_name(evidence["toplevel"])
    branch = evidence["branch"] or "unknown"

    return f"""# Micro-Log — {date_str} {time_str.replace("-", ":")}

- **Tool:** {tool}
- **Slug:** {slug}
- **Repo:** {repo}
- **Branch:** {branch}

---

## Evidence

```bash
# git rev-parse --show-toplevel
{evidence["toplevel"]}

# git branch --show-current
{branch}

# git status --porcelain
{evidence["status"]}

# git diff --stat
{evidence["diff_stat"]}

# git log -n 10 --oneline
{evidence["log"]}
```

---

## REAL_ACTIONS

<!-- What was actually done. Concrete, specific. -->
- TODO

## OUTPUTS

<!-- Files created/modified, commits, endpoints, PRs, test results. -->
- TODO

## DECISIONS

<!-- Technical choices made and why. -->
- Decision: TODO
  - Why: TODO
  - Tradeoff: TODO

## PROBLEMS

<!-- Bugs, errors, blockers encountered. -->
- Issue: TODO
  - Symptoms: TODO
  - Cause: TODO
  - Status: Open

## LEARNINGS

<!-- Insights, patterns, gotchas. -->
- TODO

## NEXT_STEPS

<!-- What comes next, in priority order. -->
- P0: TODO

## CONTENT_SEEDS

<!-- Raw ideas for posts, threads, or docs. Even just titles. -->
- Seed: TODO
"""


def write_micro_log(tool: str, slug: str, base_dir: Optional[Path] = None) -> Path:
    """
    Create a micro-log file and return its path.

    Parameters
    ----------
    tool:     technology/tool in focus (e.g. "nextjs", "prisma")
    slug:     short kebab-case task description (e.g. "auth-flow-refactor")
    base_dir: repo root override (defaults to cwd)

    Returns
    -------
    Path to the newly created file.
    """
    now = datetime.now()
    date_str = now.strftime("%Y-%m-%d")
    time_str = now.strftime("%H-%M")

    root = base_dir or Path.cwd()
    out_dir = root / "logs" / "micro" / date_str
    out_dir.mkdir(parents=True, exist_ok=True)

    filename = build_filename(date_str, time_str, tool, slug)
    out_path = out_dir / filename

    evidence = gather_evidence()
    content = build_content(date_str, time_str, tool, slug, evidence)

    out_path.write_text(content, encoding="utf-8")
    return out_path


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Create a micro-log file.")
    parser.add_argument("--tool", required="unknown", help="Technology/tool in focus (e.g. nextjs)")
    parser.add_argument("--slug", required=None, help="Short kebab-case task description")
    parser.add_argument("--base-dir", default=None, help="Repo root (default: cwd)")
    args = parser.parse_args()

    base_dir = Path(args.base_dir) if args.base_dir else None
    out_path = write_micro_log(tool=args.tool, slug=args.slug, base_dir=base_dir)

    print(f"Micro-log created: {out_path}")
    sys.exit(0)


if __name__ == "__main__":
    main()
