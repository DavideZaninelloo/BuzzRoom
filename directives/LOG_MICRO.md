# Directive: LOG_MICRO

**Trigger:** User message contains `@log`

**Compatible with:** Claude Code, Cursor Agent, Gemini CLI, Codex, any LLM-based coding tool.

---

## Purpose

Create a new append-only micro-log file capturing a precise snapshot of the current work session.
Each `@log` call produces one new file — never overwrites existing logs.

**CRITICAL RULE: Fill every section immediately. Do NOT write "TODO", leave placeholders, or defer content. If a section has no content, write `n/a`. If something genuinely cannot be determined, write `unknown: [brief reason]`.**

---

## Step 1 — Gather Evidence (run all commands before writing)

```bash
git rev-parse --show-toplevel
git branch --show-current
git status --porcelain
git diff --stat
git log -n 10 --oneline
```

Capture all output verbatim. If a command fails (e.g., not a git repo), record the error as-is.

---

## Step 2 — Determine File Metadata

From the user message or context, extract:

| Field   | How to determine                                                      |
|---------|-----------------------------------------------------------------------|
| `tool`  | The LLM/coding tool executing this log (e.g., `claudecode`, `cursor`, `gemini`, `codex`) — use `unknown` if not clear |
| `model` | The specific model version in use (e.g., `claude-sonnet-4-6`, `gpt-4o`, `gemini-2.0-pro`, `o3`) — use `unknown` if not clear |
| `slug`  | 2–4 word kebab-case summary of the task (e.g., `auth-flow-refactor`) |
| `date`  | Current date: `YYYY-MM-DD`                                            |
| `time`  | Current time: `HH-mm`                                                 |
| `repo`  | Last segment of `git rev-parse --show-toplevel` output                |

---

## Step 3 — Output Path

```
logs/micro/YYYY-MM-DD/YYYY-MM-DD_HH-mm_<tool>_<slug>.md
```

Create the directory if it does not exist.

Example:
```
logs/micro/2026-02-19/2026-02-19_14-30_claudecode_auth-flow-refactor.md
```

---

## Step 4 — Gather Context from Conversation

Before writing, scan the current conversation to identify:

| What to find         | Where to look                                              |
|----------------------|------------------------------------------------------------|
| What was asked       | User's request(s) that triggered this session              |
| What was done        | Your own tool calls, file edits, commands run              |
| What was committed   | `git log` and `git diff --stat` output                     |
| What failed/errored  | Error messages, test failures, blocked actions             |
| Technical decisions  | Choices made between alternatives during the session       |
| What remains open    | Pending work, unresolved issues, next P0                   |

This context is the primary source for REAL_ACTIONS, DECISIONS, PROBLEMS, and NEXT_STEPS.

---

## Step 5 — Write the Micro-Log

Use this template exactly. Fill every field before finishing.

```markdown
# Micro-Log — {YYYY-MM-DD} {HH:mm}

- **Tool:** {tool}
- **Model:** {model}
- **Slug:** {slug}
- **Repo:** {repo}
- **Branch:** {branch}

---

## Evidence

```bash
# git rev-parse --show-toplevel
{output}

# git branch --show-current
{output}

# git status --porcelain
{output}

# git diff --stat
{output}

# git log -n 10 --oneline
{output}
```

---

## REAL_ACTIONS

<!-- Concrete list of what was done. Each bullet = one distinct action. No vague statements. -->
- {action_1}

## OUTPUTS

<!-- Files created/modified, commits made, test results, endpoints added. -->
- {output_1}

## DECISIONS

<!-- Technical choices made and why. Only decisions actually made in this session. -->
- Decision: {decision}
  - Why: {why}
  - Tradeoff: {tradeoff}

## PROBLEMS

<!-- Bugs, errors, blockers encountered — fixed or still open. -->
- Issue: {issue}
  - Symptoms: {symptoms}
  - Cause: {cause}
  - Status: Fixed / Open

## LEARNINGS

<!-- Non-obvious insights, gotchas, or patterns discovered. -->
- {learning_1}

## NEXT_STEPS

<!-- What must happen next, in priority order. P0 = blocking. -->
- P0: {next_1}

## CONTENT_SEEDS

<!-- Raw ideas for posts, threads, or docs spawned by this session. Even just titles. -->
- Seed: {seed_1}
```

---

## Section Fill Guide

Use this table to know exactly what to write in each section:

| Section        | Source of truth                        | Good example                                                   | Bad example         |
|----------------|----------------------------------------|----------------------------------------------------------------|---------------------|
| REAL_ACTIONS   | Your tool calls + conversation context | "Fixed `project_id=0` bug in `frontend/app/memory/page.tsx`"  | "Worked on memory"  |
| OUTPUTS        | git log, git diff, file writes         | "Commit: `abc1234 fix(memory): ...`; 5 files, 355 ins"         | "Made a commit"     |
| DECISIONS      | Choices made between alternatives      | "Used `field_validator(mode='before')` to handle ORM→str"      | "Made design choice"|
| PROBLEMS       | Errors seen, tests failed, blockers    | "HTTP 500 on `POST /memories` when `project_id=0` (Fixed)"     | "Had some issues"   |
| LEARNINGS      | Non-obvious insights from the session  | "Pydantic `from_attributes=True` validates before `model_validate` override" | "Learned stuff" |
| NEXT_STEPS     | Open work, pending commits, blockers   | "P0: Run full pytest suite after scheduler commit"             | "Continue work"     |
| CONTENT_SEEDS  | Ideas sparked by the session           | "Why ORM relationships break Pydantic API contracts"           | n/a is fine         |

---

## Rules

1. **Reality-first:** Every statement must be evidenced (git output, code, conversation). Never invent.
2. **Append-only:** Always create a new file. Never edit an existing micro-log.
3. **Evidence required:** Raw git command output in the Evidence block, verbatim.
4. **Fill immediately:** Complete all sections before ending the `@log` response. No deferrals.
5. **Specific, not vague:** Name files, functions, commit hashes. "Fixed null bug in `app/schemas/__init__.py:42`" not "fixed bug".
6. **`n/a` vs `unknown`:** Use `n/a` when a section genuinely doesn't apply. Use `unknown: [reason]` when it should apply but info is unavailable.
7. **Sections are required** even if `n/a` — never omit a section.
