feature: -
phase: SPEC
gate: open
outline: -
part: -
base: -
current_task: -

## Task board
| id | status | note |
|----|--------|------|

## Findings board
> Filled at TRIAGE from 05-review.md + 04-test-report.md + 07-ux-audit.md + /security-review. The human picks which ids get fixed.
| id | severity | source | where | decision |
|----|----------|--------|-------|----------|

<!--
Owned by the orchestrator (main session) only - subagents must not write here.
Keeps two writers from clobbering each other and keeps status in one place, not synced with 03-tasks.md.

feature:  <slug> - matches docs/features/<slug>/ (a part of a large feature: <feature>/p0n-<name>)
phase:    SPEC | UX | PLAN | BUILD | VERIFY | TRIAGE | FIX | SHIP
gate:     open = keep working | awaiting-pm = stopped for human approval (outline gate, GATE 1-3, or an amendment)
outline:  docs/features/<feature>/00-outline.md when the work was split into parts, else -
part:     P-0n currently in progress, else -
base:     commit recorded when BUILD starts - VERIFY reviews the diff from here
status:   todo | in-progress | implemented | verified | blocked | done
          (no per-task review status: review and qa run once over the whole feature, in VERIFY)
decision: pending | fix | wont-fix - set by the human at TRIAGE (GATE 2), never by an agent
-->
