---
name: task-ledger
description: >
  Set up and maintain file-based task tracking for agent-driven development
  in a code repository: a single task backlog (ledger) with a current-task
  navigation table on top, a fixed status vocabulary, per-task evidence
  files, delivery backfill rules in AGENTS.md, and an optional multi-agent
  orchestration layer (.agent-tasks/ plan/handoff/review) for long tasks.
  Use when the user says tasks get lost across agent sessions, asks where a
  project stands, wants a task backlog / 台账 / 任务状态 for a repo, starts
  agent-driven development on a new project, or asks to check, claim, close
  or hand off a task in a project that uses this system. Do NOT use for
  personal todos, reminders or calendar tasks — this is only for development
  tasks inside a code repository.
---

# Task Ledger — repo-local task status for agent-driven development

The problem this solves: when a human drives coding agents (Claude Code,
Codex, Antigravity, ZCode, …) across many sessions, progress lives in chat
transcripts and scattered logs, and after a few days nobody — human or
agent — can say what is done, what is blocked, and what is next.

The fix is not a tool. It is three repo files plus two rules:

1. **One ledger** — `docs/task-backlog.md` is the single source of truth
   for task status. Its top is a *current navigation table* (status | task
   | next step & evidence), so the project's state reads in 30 seconds.
2. **Evidence per task** — every claim of "done" links to an evidence file
   or artifact directory with commands, exit codes and actual results.
3. **Backfill is part of delivery** — `AGENTS.md` requires agents to start
   from the navigation table and to update the ledger (status, actual
   version, evidence, next step) before a delivery counts as complete.

This pattern was distilled from a production project (2610_dudu) where it
carried 40+ tasks across months of multi-agent work without losing state.

## Two modes

### Mode A — Set up the system in a repository

Run once per project. Do not overwrite an existing backlog; if one exists,
switch to Mode B.

1. **Inspect first.** Read the repo's existing `AGENTS.md` / `CLAUDE.md`,
   docs index, and any existing task/progress files. Reuse the project's
   doc layout (e.g. an existing `docs/`), evidence location (an existing
   `out/` or `docs/evidence/`), and verification commands. Never create a
   parallel system next to an existing one.
2. **Create `docs/task-backlog.md`** from `templates/task-backlog.md`:
   navigation table, status vocabulary, claim rules, completion
   definition, evidence convention, task-card table. Prefill it from
   verifiable current state only (git log, existing verification output,
   docs) — mark anything unverified as such, never reconstruct progress
   from memory or chat summaries.
3. **Create `docs/templates/agent-task/`** with the three orchestration
   templates from `templates/agent-task/` (01-plan, 02-handoff, 03-review).
4. **Patch `AGENTS.md`** with the two snippets in
   `templates/agents-rules.md`: a start rule (locate your task from the
   navigation table; status = ledger + evidence, not chat) and a delivery
   rule (backfill status/version/evidence/next step; no backfill = not
   delivered; register actual agent + start time + input version when
   claiming). Adapt anchor points to the file's existing sections instead
   of renumbering blindly.
5. **Link the ledger** from the docs index if the project has one.
6. Report exactly which files were created/edited and what was prefilled
   from which evidence.

### Mode B — Operate: claim, work, close, hand off

- **Claim**: check the card's preconditions are `done`, no other owner
  holds its files, and the deliverable + acceptance criteria are readable.
  Record actual agent/harness, start time, input version (baseline
  commit), and allowed file scope on the card; set status `doing`.
- **Work**: change only the declared file scope. If out-of-scope files are
  needed, register that in the ledger first — never edit first and
  explain later.
- **Verify**: run the card's required checks. Record results in the
  evidence file (`templates/evidence.md`) with command, environment,
  exit code, and actual result. Report each check as exactly one of:
  passed / failed / not run / awaiting human / externally blocked.
  Never present "not run" as "passed".
- **Review**: code complete is `review`, not `done`. An independent
  reviewer (not the implementer) checks the candidate; sensitive changes
  (auth, crypto, permissions, data migration) get an extra security pass.
- **Close**: a card is `done` only when all of these hold: acceptance
  behaviour met, required checks passed, independent review resolved,
  related docs synced, no unresolved high-risk issue, evidence
  reproducible. Then update the card **and** the navigation table, and
  name the next claimable task.

## Status vocabulary (fixed — do not invent new states)

| Status | Meaning |
| --- | --- |
| `todo` | Not started. Does **not** mean dependencies can be skipped. |
| `doing` | Exactly one owner is executing. |
| `review` | Implemented; awaiting independent review or human acceptance. |
| `done` | Evidence complete per the completion definition above. |
| `blocked_input` | Waiting for a human decision. |
| `blocked_external` | Missing device, service, account or environment. |
| `blocked_dependency` | A predecessor task is not finished. |

Orchestration sub-states (inside `.agent-tasks/` only, never in the
ledger): stages `PLANNING → READY_FOR_EXECUTION → INTEGRATING →
READY_FOR_REVIEW → DONE / BLOCKED`; sub-cards `PENDING → IN_PROGRESS →
READY_FOR_INTEGRATION → INTEGRATED / BLOCKED`; review verdicts `PASS` /
`CHANGES_REQUESTED`.

## Long tasks: orchestration layer

Trigger only for long tasks with cross-module parallel work, multi-role
or cross-session handoff (typically ≥3 sub-cards). Single-card work stays
in the ledger alone — over-orchestrating small work is an anti-pattern.

Create `.agent-tasks/<YYYYMMDD-task-slug>/` (local process state, add to
`.gitignore`) with the three templates: plan (goals, frozen contracts,
dependency graph, file ownership), handoff (current stage, claims,
blockers, verification log, next action), review (independent review
bound to a specific candidate version). Rules that make it work:

- **Single writer** for the status master table (the coordinator);
  parallel workers write `workers/<Task ID>.md`, the coordinator merges
  summaries serially.
- **File ownership is exclusive** across parallel sub-cards, including
  new files; shared contracts, lockfiles and migrations are frozen by a
  serial sub-card first, with one named writer.
- **Review is bound to a candidate version.** Any later code change
  re-opens the affected checks.
- **Rework fuse**: after 2 consecutive `CHANGES_REQUESTED` on the same
  sub-card/candidate, or when a frozen contract turns out to be wrong,
  stop retrying, mark `BLOCKED`, and escalate to plan revision or a
  human decision.
- When the batch closes, backfill the ledger and evidence; the
  `.agent-tasks/` directory may then be kept for local retrospective or
  cleaned up.

Full procedure: `templates/orchestration.md`.

## Anti-patterns (these are how the system dies)

- Progress reported only in chat, never written back to the ledger.
- A second progress file (STATUS.md, TODO.md, a wiki page) competing
  with the ledger — one source of truth, links everywhere else.
- Marking `done` without a commit/evidence link, or summarising test
  output instead of keeping raw exit codes and paths.
- An append-only mega-log as the only record — logs are evidence, the
  ledger is the index that points at them.
- Inventing status words per task, or leaving "next step" blank.
- Reconstructing history from memory when prefill­ing: verify against
  git and artifacts, and label the unverified remainder explicitly.
