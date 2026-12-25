---
name: plan-story
description: Plan a story as a visual artifact you comment on and approve, then write the execution plan and slices.
argument-hint: "Story key or idea, plus any links or context"
disable-model-invocation: true
---

# Plan Story

Turn a story into a **visual plan**: a page the user reads, answers questions
on, and approves before any code is written. The user is a visual reader, so
pictures of the system carry the plan and prose supports them.

Invoking this skill authorizes three side effects: assigning the story to the
user, moving it to in progress, and publishing the private artifact. Every other
tracker, git, or code change waits for the user to ask.

## Steps

### 1. Pull in the story

Read the story in full: description, acceptance criteria, comments, parent, and
linked issues, plus everything the user linked. Use the session's Jira
connector, or the `acli-jira` skill when there is none.

When the user gave an idea instead of a key, search the tracker for a matching
story. If none exists, create it when the user asked for that; otherwise offer.

Assign it to the user and move it to the project's own in-progress status. If
someone else holds it, ask first.

Done when every requirement and acceptance criterion is listed, and a re-read of
the story shows the user as assignee and the new status.

### 2. Trace it through the latest main

Fetch, then read the code at the up-to-date default branch. Follow each
requirement end to end through the running system: screen, API, service, data,
and the permission checks between them. Read the ADRs, contracts, and glossary
that govern that path.

Treat the user's premises as claims to check ("the backend half is already in
main").

Done when every requirement maps to code that already does it, code that must
change, or a gap, and every premise is confirmed or corrected.

### 3. Sort the unknowns

Give each unknown one home:

- **Settled**: the repo, story, or an ADR answers it. Cite the source.
- **Yours to research**: a technical or best-practice choice. Investigate it
  from primary sources, decide, and record it as settled with the reason.
- **Clarifying question**: product behaviour, scope, cost, policy, or reversing
  an ADR. Only the user can answer.

Done when every remaining question is one the user alone can answer and its
answer would change the plan or slices.

### 4. Build the artifact

Build the page from [The artifact](#the-artifact), following the client's own
artifact guidance. Run its prose through the `humanizer` skill when installed;
otherwise write short, plain, specific sentences.

Publish it as an artifact. In a client without artifacts, write a
self-contained `.scratch/<feature-slug>/story-plan.html` instead.

Done when every requirement appears in Plan and in a slice, and you have looked
at the rendered page at desktop and phone widths and found every diagram legible
with no clipped or overlapping text. Reply with the link, any premise you
corrected, and how many questions are open.

### 5. Fold in the answers

Answers arrive as artifact comments or chat. For each one:

- Mark the question decided, showing the chosen option and date.
- Carry the decision through every diagram, table, and slice it touches.
- "Not understanding the question" means rewrite it around a concrete example.
- Work pushed out of scope becomes a follow-up story drafted on the page. Create
  it in the tracker when the user asks.

Republish to the same URL. Done when no part of the page contradicts a decision.
Once no question is open, say so and ask for approval of the plan and slices.

### 6. Write the plan and slices

When the user approves, call `create-execution-plan`, then
`create-implementation-slices`, with the artifact and its decisions as the
source. The Slices section is the displayed breakdown, so this approval
satisfies that skill's approval gate unless the breakdown has changed since.

Then stop and report the files. Approval of the plan is not a go-ahead to build:
implementation starts when the user says so, usually with `run-workflow`.

## The artifact

Open with what the user will be able to do, the story link, and where the plan
stands. Then these sections, in order:

| Section | Answers | Show it as |
| --- | --- | --- |
| **Why and the value** | Who is stuck today, and what do they gain? | A small today/after picture for each benefit. State what is unmeasured. |
| **Before and after** | What changes for the person using it? | Paired screen sketches, then the same request as two sequence diagrams: where it stops today, and how it completes. For work with no UI, pair the requests and responses. |
| **Clarifying questions** | What do I need from you? | One block per question, then the settled list with sources. |
| **Plan** | What changes in the system? | The path through the system with each closed or missing step marked and tagged with the slice that fixes it. Add a data flow, permission grid, or state diagram where a requirement turns on one. |
| **Slices** | In what order is it built? | A dependency diagram, then per slice: what it delivers, what changes, the proof, where in the repo, and what it waits for. |

After Slices, add follow-up stories and what this story won't fix, when there
are any.

**Visuals.** Each one shows a mechanism the reader would otherwise assemble from
prose, using real names from the system and one realistic example carried through
the page. Test each: if removing it loses no decision or understanding, remove
it. Label arrows with what moves, and give colours one meaning throughout.

**Questions.** Ask in terms of what a person will see or be able to do, with an
example when it hinges on system behaviour. Give the options with your
recommendation first, what each one costs, and the slices it affects.

**Slices.** Make them vertical and say which is the first the user can see. State
how many pull requests they form. End with an end-to-end check that exercises the
whole flow as the real user would.
