# Directive: LOG_DAILY

**Trigger:** User message contains `@daily`

**Compatible with:** Claude Code, Cursor Agent, Gemini CLI, Codex, any LLM-based coding tool.

---

## Purpose

Merge all micro-logs from today into a single structured daily log.
The daily log is the canonical record for the day — suitable for RAG memory ingestion, content creation, and retrospectives.

---

## Step 1 — Determine Today's Date

Use the current date: `YYYY-MM-DD`.

---

## Step 2 — Read All Micro-Logs for Today

Source directory:
```
logs/micro/YYYY-MM-DD/
```

Read every `.md` file in that directory. If the directory does not exist or is empty, output:

```
No micro-logs found for YYYY-MM-DD. Run @log during work sessions first.
```

**Handling incomplete micro-logs:** If a micro-log has sections filled with `TODO`, `unknown`, or placeholders, skip those bullets during merge. Only include content that is concrete and evidenced.

---

## Step 3 — Parse Each Micro-Log

For each file, extract the content of these sections:
- `REAL_ACTIONS`
- `OUTPUTS`
- `DECISIONS`
- `PROBLEMS`
- `LEARNINGS`
- `NEXT_STEPS`
- `CONTENT_SEEDS`

Also extract header metadata: `Tool`, `Model`, `Slug`, `Repo`, `Branch`.

Build a list of all tools and models used (from the `Tool` and `Model` fields of each micro-log).

---

## Step 4 — Compute Stats and Group by Agent

From the Evidence blocks and headers of all micro-logs, extract:
- Total commits made today (unique hashes from git log across all logs)
- Total files changed (sum `git diff --stat` final line across sessions, deduplicated)
- Sessions count (= number of micro-log files)

**Group sessions by tool+model pair.** For each unique (Tool, Model) combination, collect:
- The session slugs/times that used that pair
- The REAL_ACTIONS performed in those sessions
- The OUTPUTS produced (commits, files, test results)

This allows the daily log to answer "what did each agent actually do today".

---

## Step 5 — Merge Rules

| Rule                  | Detail                                                                 |
|-----------------------|------------------------------------------------------------------------|
| **Group by repo**     | If multiple repos appear, use separate subsections under each section. |
| **Deduplicate**       | Remove exact-duplicate bullet points across micro-logs.                |
| **Reality-first**     | Only include items present in source micro-logs. Never invent content. |
| **Preserve context**  | Keep file references, commit hashes, and decision rationale intact.    |
| **Skip incomplete**   | Skip bullets that are `n/a`, `unknown`, `TODO`, or empty when merging. |
| **Preserve all open** | Always include PROBLEMS with Status: Open in the final log.            |

---

## Step 6 — Output Path

```
logs/daily/YYYY-MM-DD.md
```

Create the directory if it does not exist. Overwrite if the file already exists (idempotent re-runs).

---

## Step 7 — Write the Daily Log

```markdown
# Daily Log — {YYYY-MM-DD}

- **Repos:** {comma-separated list of repos}
- **Branches:** {comma-separated list of branches}
- **Micro-logs merged:** {count} files

---

## Stats

<!-- Aggregate numbers from Evidence blocks. -->
- Sessions: {count} micro-logs
- Commits today: {count} (unique hashes)
- Files changed (approx): {sum from diff stats}

---

## Agents

<!-- One subsection per unique (Tool + Model) pair. Lists what that agent actually did. -->

### {Tool} — {Model}
- Sessions: {time1}, {time2} ({slug})
- Did: {bullet per REAL_ACTION from those sessions}
- Produced: {bullet per OUTPUT from those sessions}

### {Tool2} — {Model2}
- Sessions: {time} ({slug})
- Did: {bullet per REAL_ACTION}
- Produced: {bullet per OUTPUT}

---

## 1. REAL_ACTIONS

<!-- Merged and deduplicated. Concrete, specific. No vague statements. -->
- {action}

---

## 2. OUTPUTS

<!-- Files, commits, PRs, endpoints, test results. -->
- {output}

---

## 3. DECISIONS

<!-- Technical choices + rationale. -->
- Decision: {decision}
  - Why: {why}
  - Tradeoff: {tradeoff}

---

## 4. PROBLEMS

<!-- All bugs and blockers from the day. Flag open ones clearly. -->
- Issue: {issue}
  - Symptoms: {symptoms}
  - Cause: {cause}
  - Status: Open / Fixed

---

## 5. LEARNINGS

<!-- Insights worth keeping for future sessions and memory. -->
- {learning}

---

## 6. NEXT STEPS

<!-- Prioritized work for next session. -->
- P0: {next}

---

## 7. CONTENT SEEDS

<!-- Raw material for posts, threads, docs. -->
- Seed: {seed}

---

## Sources

<!-- List of micro-log files merged into this daily log. -->
{list of source file paths, one per line}
```

---

## Rules

- **Reality-first:** Only content present in micro-logs. If a section is empty across all logs, write `n/a`.
- **Idempotent:** Running `@daily` multiple times rewrites the same file with the latest data.
- **Deduplication:** Identical bullet text (case-insensitive, trimmed) appears only once.
- **No invention:** Do not speculate or fill gaps. If it wasn't in a micro-log, it doesn't appear here.
- **Sources section required:** Always list which micro-log files were merged.
- **Open problems carry forward:** Any PROBLEM with Status: Open must appear in the daily log, even if it was the only content in that section.
- **Stats are approximate:** If diff stats overlap across sessions, note "(approx)" — precision is not required.
