# Worker Prompt Packets

Use these packet outlines when spawning host workers or when serializing the same work in the parent context. Packets are instructions for local agent work; they are not shell commands and do not require a terminal runner.

Start every spawned worker with a fresh context window, not a fork of the parent conversation, so the packet is its only context. Use a fresh worker for each slice, review lane, refactor, repair, and PR body task.

All packets must preserve the workflow boundaries:

- no commits,
- no branches,
- no pull requests,
- no pull request comments,
- no Jira updates,
- no pushes,
- no workflow transitions,
- no external workflow side effects.

## Implementation Worker Packet

Use one packet per implementation slice.

```markdown
Use `ai-workflow:implement-scope` in workflow mode.

Repository:

Feature root:

Slice path:

Selected explicit slice list recorded at:

Dependency status:

Write boundary:

Parallel safety:

Concurrency group:

Current dirty files relevant to this boundary:

Validation expected:

Instructions:
- Read the slice and parent execution plan.
- Confirm the slice path is in the recorded explicit slice list.
- Rediscover repo guardrails.
- Implement only this slice.
- Keep edits inside the write boundary.
- Write exactly one implementation summary under `.scratch/<feature-slug>/implementation/`.
- Leave changes uncommitted.
- In a parallel batch, run only focused validation for this slice, and never run `git stash`, `git checkout -- <path>`, `git restore`, or `git reset`.
- Report status, changed files, validation evidence, risks, and summary path.
```

## Review Lane Worker Packet

Use one packet per enabled review axis when host support allows delegated or parent-orchestrated lanes. The axes are `Standards` and `Spec`.

```markdown
Use the independent review axis named below as a read-only evaluator.

Repository:

Feature root:

Review Axis:

Review target:

Source inputs:

Prior review inputs, if any:

Response and repair inputs, if any:

Instructions:
- Stay read-only.
- Inspect the supplied source inputs and current target.
- Produce findings using the normalized review finding schema.
- Keep Standards and Spec findings independent; do not rerank or blend them.
- Preserve prior finding IDs during re-review.
- Record validation evidence and gaps.
- Do not edit files, commit, push, create branches, create pull requests, post comments, update Jira, or perform external workflow actions.
```

## Refactor Invocation Packet

Run refactor once after all implementation slices complete.

```markdown
Use `ai-workflow:refactor`.

Repository:

Feature root:

Refactor boundary:

Source inputs:

Implementation summaries:

Feature-level refactor summary path:

Validation expected:

Instructions:
- Refactor only inside the approved boundary.
- Preserve behavior.
- Do not run per-slice refactor passes.
- Write or return the required refactor summary.
- Leave changes uncommitted.
```

## Repair Invocation Packet

Run repair at most once and only after the source review summary is available.

```markdown
Use `ai-workflow:repair-findings`.

Repository:

Feature root:

Repair boundary:

Source review summary:

Cycle-specific repair summary path:

Validation expected:

Instructions:
- Consume the review summary directly and normalize its repair-ready findings.
- Repair only automated-repair eligible findings inside the boundary.
- Keep repair single-pass and single-agent.
- Do not repair human-required, manual-only, optional, external, destructive, unauthorized, or out-of-boundary findings.
- Write the repair summary.
- Leave changes uncommitted.
```

## PR Body Invocation Packet

Write the PR body after the workflow reaches a terminal state.

```markdown
Use `ai-workflow:pr`.

Repository:

Feature root:

Base branch:

Change target:

Source artifacts:

Terminal state:

Run summary path:

Instructions:
- Write the PR body to `.scratch/<feature-slug>/pr-body.md`; it is both the local engineer review handoff and the future PR description.
- Draw on implementation, refactor, review, repair, and validation evidence; carry unresolved findings and human decisions under Merge Danger and the terminal state under Trace.
- Do not create pull requests, post comments, update Jira, commit, push, or perform external workflow actions.
```
