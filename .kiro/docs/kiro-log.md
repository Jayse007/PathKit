# Kiro usage log

This file records how Kiro was used to build PathKit, with evidence you can check in this repository.
It is written for the Kiroween 2026 judges and as the source for the Kiro write-up.

Last updated: 4 December 2026. Nothing in this
file is estimated unless it says so.

## 1. Summary for judges

PathKit's core library (`packages/pathkit`) was built spec-first in Kiro: requirements, then design, then a
list of 79 tasks that Kiro executed one at a time. Seven more specs followed (`orbit-around`,
`constraint-checklist`, `setup-scripts`, `skeleton-bench`, `shot-rail`, `deploy`, `repo-docs`). Two of them
build the demo apps Skeleton Bench and Shot Rail on top of PathKit. The repository has 252 commits (author's
count, 4 December 2026). A human ran every test run and pushed every commit.

| Kiro feature | Used? | How it was used | Evidence in this repo |
| --- | --- | --- | --- |
| Spec-driven development | Yes, heavily | Eight specs (`path-core`, `orbit-around`, `constraint-checklist`, `setup-scripts`, `skeleton-bench`, `shot-rail`, `deploy`, `repo-docs`), each with requirements, design and tasks. Kiro wrote the source and test files from them, task by task. | `.kiro/specs/` |
| Steering docs | Yes | Five steering files that stop Kiro repeating mistakes it had already made. Four always apply, one applies only to test files. The folder was not listed again on 4 December 2026, so this count is the earlier one. | `.kiro/steering/` |
| Property-based testing | Yes | The path-core design states 45 numbered correctness properties and the orbit-around design 13 more (O1 to O13). They are written as `fast-check` tests. Kiro's own property-test tracking recorded one result. | `.kiro/specs/path-core/design.md`, `.kiro/specs/orbit-around/design.md`, `packages/pathkit/test/`, `tasks.meta.json` |
| Known-issues log | Yes | Every time Kiro or its environment caused a problem, it was written down with the fix. 11 entries. | `.kiro/docs/known-issues.md` |
| Agent hooks | Yes | Three command hooks, none of which uses credits: `guard-terminal` (blocks every terminal command Kiro tries to run), `guard-core` (blocks writes to the frozen core unless unlocked on purpose) and `constraint-checklist` (runs before each spec task and reports places a new constraint forgot; whether the agent always sees its output is not proven). | `.kiro/hooks/`, `.kiro/docs/hooks-notes.md` |
| MCP server | Not yet | A small PathKit MCP server is a stretch goal only. | none yet |
| Custom agents, powers, workflows | No | Not planned at the moment. | none |

Kiro version used: 1.4.154. Models used: Auto.

## 2. How the work was done

1. Write the requirements as numbered acceptance criteria ("THE system SHALL ...").
2. Write the design, including a numbered list of correctness properties that must always hold.
3. Break the design into tasks. Each test is its own task and points at the properties it checks.
4. Ask Kiro to execute one task, or a short run of tasks, at a time.
5. The author runs `npm.cmd test` and pastes the output back to Kiro, because Kiro could not see the output
   of that command in this environment (see known issue KI-8).
6. The author pushes the commit manually.
7. The commit is then reviewed separately (see section 5).

Numbers measured from the repository on 2026-11-20 (path-core only; the later figures are in the next table):

| Measure | Value |
| --- | --- |
| Requirements | 10, with about 100 numbered acceptance criteria |
| Correctness properties in the design | 45 |
| Tasks, all complete | 79 (`tasks.md`) |
| Task execution records written by Kiro | 248 records across 73 distinct executions, in one Kiro chat session (`tasks.meta.json`) |
| First and last execution record | 2026-11-17 and 2026-11-20 (UTC) |
| TypeScript written (source and tests) | about 12,650 lines |
| Test files and tests | 55 files, 348 tests, 0 failed, 0 skipped (author's run, commit `2b62a0c`) |
| Commits | 52 (28 on 2026-11-19, 24 on 2026-11-20) |
| Steering files | 5 |
| Known issues logged | 11 |

Numbers given or read on 4 December 2026:

| Measure | Value | Source |
| --- | --- | --- |
| Commits in the repository | 252 | author's count, 4 December 2026 |
| Specs | 8 | `.kiro/specs/` |
| Tests, core (`packages/pathkit`) | 72 files, 481 tests passed (348 from path-core plus 133 from orbit-around) | reviewer's run of `npm test`, 4 December 2026 |
| Tests, Shot Rail | 59 files, 1052 tests passed | author's run, commit `09659d4` |
| Tests, Skeleton Bench | 36 files, 325 tests passed | author's run, commit `d9206db` |
| Tests, Skeleton Bench, earlier | 30 files, 303 tests passed | `.kiro/specs/repo-docs/tasks.md`, task 3, 3 December 2026 |
| Tasks, `path-core` | 79 | `.kiro/specs/path-core/tasks.md`, as recorded above |
| Tasks, `orbit-around` | 26 | this log, entry of 2026-11-22 |
| Tasks, `constraint-checklist` | 23 numbered sub-tasks in 9 groups | `.kiro/specs/constraint-checklist/tasks.md` |
| Tasks, `setup-scripts` | 17 numbered sub-tasks in 7 groups | `.kiro/specs/setup-scripts/tasks.md` |
| Tasks, `deploy` | 5 | `.kiro/specs/deploy/tasks.md` |
| Tasks, `repo-docs` | 7 | `.kiro/specs/repo-docs/tasks.md` |
| Tasks, `shot-rail` and `skeleton-bench` | not counted | the two files are long and use sub-numbers (for example 36.4.10); no count was made |
| Known issues logged | 11 (KI-1 to KI-11) | `.kiro/docs/known-issues.md` |

## 3. Credits

| Date | Credits used so far | Note |
| --- | --- | --- |
| 2026-11-15 | 0 of 4,000 | Hackathon credits received |
| 2026-11-19 | about 112.74 | As recorded in the project brief |
| 2026-11-20 | 493.14 | Read the number from the Kiro usage page |
| 2026-11-22 | 559.86 | Before the orbitAround implementation tasks. The spec files (requirements, design, tasks) and the hook work were already done |
| 2026-11-22 | 606.54 | After orbitAround finished (26 tasks, 3 checkpoints). Implementation cost: 606.54 minus 559.86 = 46.68 |
| 2026-11-23 | 676.55 | Before the setup-scripts implementation tasks. Since 606.54, the constraint-checklist spec and build and the setup-scripts requirements, design and tasks cost 70.01 together (676.55 minus 606.54) |
| 2026-11-23 | 698.41 | After the setup-scripts implementation. Implementation cost: 698.41 minus 676.55 = 21.86 |
| 2026-12-04 | 2841.03 | Read from the Kiro usage page by the author. No per-phase figure is given for the apps, because no two recorded numbers exist for those phases |

One incident wasted time: a multi-line PowerShell command made the terminal stop answering, and Kiro's attempt
to run shell commands lost time. The "48 minutes" first recorded here were mostly Kiro waiting for the author
to approve file changes (corrected by the author on 4 December 2026). The time lost to the shell attempt was not
measured. "About 1.18 credits" is the figure recorded at the time and was not re-checked. The incident led to a
steering rule (`windows-terminal.md`).

## 4. Where Kiro got things wrong, and what changed

These are the useful parts of the log. Each one changed how the project is run.

| What happened | Fix | Where it is recorded |
| --- | --- | --- |
| Kiro wrote a file from the terminal with a multi-line string and the terminal stopped answering. The 48 minutes first recorded were mostly Kiro waiting for the author to approve file changes (corrected by the author on 4 December 2026). The time lost to the shell attempt was not measured, and "about 1.18 credits" is the figure recorded at the time, not re-checked. | Rule: never write files from the terminal; one-line commands only. | KI-1, `windows-terminal.md` |
| Kiro could not see the output of `npm.cmd test`, so it guessed or added extra commands. | The author pastes the output. Kiro is told not to run it. | KI-3, KI-8 |
| Kiro ran `npx tsc` and timed out, because TypeScript is not installed on purpose. | Rule: Kiro runs only `npm.cmd test` and a few diagnostics. | KI-7 |
| Kiro wrote relative imports without `.js`. Tests passed but the type checker found errors. | Steering rule `typescript-imports.md`. | KI-9 |
| Random test data was not random: one generator made 93% of its directions almost exactly along an axis. | Replaced with evenly spread generators; rule to check what a generator really produces. | `testing-conventions.md` |
| One property test took 15.7 s because it called `expect` about 15 times per frame. | Rule: plain checks inside loops; a test file over 5 s counts as a defect. | KI-10, `testing-conventions.md` |
| 23 tests failed because Kiro compared a custom error type to a plain `Error`. | Rule 6 in `testing-conventions.md`. | `testing-conventions.md` |
| Kiro said some lines would be caught by a test. Breaking the code on purpose showed they would not. | Kiro now lists, for every test, the exact source line it should catch. Lines nobody can catch are listed honestly. | `testing-conventions.md` (rule 4) |
| A test for path-end detection read its expected answer from the data it was checking, so it could not notice a wrong choice. | Test rewritten to compute the answer from the scene alone. | `packages/pathkit/test/linter/property-38.test.ts` |
| Kiro explained the heap-growth test wrongly: it only detects memory that is kept, not short-lived garbage. | Wording corrected in the design and the test comments. | `design.md`, `test/evaluate/` |
| Kiro quoted source line numbers that were often wrong, and predicted test counts that were often wrong. | Line numbers are checked with a search. Real counts come from the author's run. | Not yet written into a steering file (to do) |
| Kiro ran terminal commands it was told not to run. | A hook (`guard-terminal`) now blocks every terminal command, so the rule no longer depends on the prompt. | `.kiro/docs/hooks-notes.md` |
| A hook's output did not always reach the agent: a sub-agent reported it on 2026-11-22, the main agent received nothing on 2026-11-23. | The checklist hook is kept as a reminder only. The real safeguard is the author running `node scripts/check-constraints.mjs --strict` before declaring a constraint finished. | `docs/adding-a-constraint.md`, `.kiro/docs/hooks-notes.md` |
| Kiro could not check which files a task changed. | Each pushed commit is checked against the files the spec allows. | `.kiro/specs/constraint-checklist/`, `.kiro/specs/setup-scripts/` |
| Design problems found in review before any code was written for the setup script: a deprecated way to start npm on Windows, output that can be lost when the program exits, a default output limit of 1 MiB, and a child program that could wait for keyboard input. | The design was edited first. | `.kiro/specs/setup-scripts/design.md` |
| The first tests for both scripts missed real breaks (examples: a script that reads standard input would hang the hook; the exit code with two failures; the exit code of the setup function). | Tests added until each break failed a test. | `scripts/check-constraints.test.mjs`, `scripts/setup.test.mjs` |
| An edit tool overwrote the next requirement heading in skeleton-bench `requirements.md` (Requirement 14) during the clearance change. It was the second time, after the `design.md` "x" incident. | Rule: after any edit to a spec file, re-read the lines around the edit and check the neighbouring headings. | `.kiro/specs/skeleton-bench/requirements.md` |
| In Skeleton Bench task 6.1 Kiro first tried to read a file with a terminal command. The `guard-terminal` hook blocked it, as designed. | Kiro reads files with its file tools. The block needed no change. | `apps/skeleton-bench/docs/build-notes.md` (Task 6.1) |
| Kiro reported tasks as written but not run (for example task 9.1: "Nothing has been run or opened"), because the guard-terminal hook blocks terminal commands and the author runs them. Their results were known only after the author pasted output. | Both app specs say a task is not done until the author has pasted passing output, and that Kiro reports counts only from that output. | `apps/skeleton-bench/docs/build-notes.md` (Tasks 9.1, 10.1), `.kiro/specs/shot-rail/tasks.md` (Execution Rules) |
| Shot Rail task 36.4.9c: a type error (TS2322 in `car-mesh.ts`) passed the tests and the build. The editor diagnostics tool had said "no diagnostics" for that file. | The author ran `npx.cmd tsc --noEmit` from `apps\shot-rail`. The notes say the build is `vite build` and does not type-check. | `apps/shot-rail/docs/build-notes.md` (Task 36.4.9c) |
| Shot Rail tasks 36.4.9a and 36.4.9b: Kiro's own tests had wrong expected values. One expected z of 0.398998 where the code gave 0.399004 (the code was right). Another assumed z only increases along a wheel arch. | The tests were corrected. The code was not changed. | `apps/shot-rail/docs/build-notes.md` (Tasks 36.4.9a, 36.4.9b) |
| Shot Rail task 36.4.9c: one new test timed out at 5000 ms (one `expect` for each of about 30,000 numbers), and another used a wrong model of the car's extents. | Both tests were fixed afterwards. The task had been closed at the author's instruction before a passing run. | `apps/shot-rail/docs/build-notes.md` (Task 36.4.9c) |
| Shot Rail task 36.4.5b: Kiro estimated 7 px a character for the timeline labels. The author measured about 5.8 px in a browser, and the longest time text did not fit the 116 px pill. | Pill width changed to 128 px and the estimate to 6 px, with tests. | `apps/shot-rail/docs/build-notes.md` (Task 36.4.5b, 5c) |
| Shot Rail Status line (look check, 3 December 2026): it showed a stale sentence ("paused at frame 0") after the frame changed, and went blank after some settings changes. | A message now says what was done and the new value, never where the Timeline is. | `apps/shot-rail/docs/build-notes.md` (Look-check fixes of 3 December 2026) |
| Skeleton Bench task 14.1: the reviewer could not find some claims on the cited pages, and seven links did not open (three, then four more). | The claims were removed or reworded and the links deleted. No replacement links were added. | `apps/skeleton-bench/docs/build-notes.md` (Task 14.1 follow-up and follow-up 2) |

Known limits in the finished code are documented, not hidden. KI-11 describes a closed-path orientation
snap that remains.

## 5. Tools other than Kiro

The planning, the prompts given to Kiro and an independent review of every commit were done with a separate AI assistant (Claude, from Anthropic) in a chat. The reviewer re-ran each commit in a clean copy, type-checked it, and broke the code on purpose to check that tests fail (about 150 single-line breaks for the core, about 125 for the constraint checklist and about 140 in total across the checklist and the setup scripts). The reviewer wrote no file in this repository. Kiro wrote every source, test, script and hook file from the specs. The author typed no text of their own into the repository. Text that was written in the chat and then saved or applied by Kiro or the author: the two `brief.md` files (`.kiro/specs/constraint-checklist/` and `.kiro/specs/setup-scripts/`), the first version of `docs/adding-a-constraint.md`, one sentence in the README, two lines in `.kiro/steering/windows-terminal.md`, some spec edits, and the edits to this log dated 2026-11-23.

From 24 November the reviewer also rendered the apps in a browser to check the screens. Design choices (colours, layout, some wording) were proposed in the chat and approved by the author before Kiro implemented them from prompts. Kiro wrote the files.

The official rules page, as read on 2026-11-20, requires entrants to "build a working software application
using Kiro" and to disclose other pre-existing code or work. It had no rule about using other AI tools.
Keep this section accurate regardless.

## 6. Still to add (as the project continues)

- The two demo apps: which Kiro features each one used. What went wrong is in section 4 and in each app's `docs/build-notes.md`.
- Credits used per phase for the apps and the later specs. Only a total (2841.03 on 4 December 2026) is recorded.
- Task counts for `shot-rail` and `skeleton-bench` (see section 2).
- A short, honest list of what Kiro was bad at, in one place. Section 4 holds the separate cases.

## 7. How to keep this log current

After each Kiro session add one entry with the date, the task, the credits used, and anything Kiro got wrong.
Keep entries short. Copy the facts from the repository, not from memory.

```
### YYYY-MM-DD - task or topic
- What Kiro did:
- Credits used:
- What went wrong or surprised me:
- Change made because of it (file or rule):
```

### 2026-11-22 - orbitAround constraint (spec orbit-around, implementation)
- What Kiro did: executed the 26 tasks one at a time in three groups, each ending at a checkpoint where I ran
  `npm.cmd test` and pasted the output. Changed `src/scene.ts`, `src/bake.ts` and `src/index.ts`, and added
  133 tests (13 property tests). Kiro itself spotted, while reading the design, that a lookup table keyed by axis
  tokens would break an existing test, so the design uses a rule derived from the axis vector instead.
- Credits used: 46.68, read from the Kiro usage page before and after (559.86 before).
- What went wrong or surprised me: (1) The type check, which the author runs, found four errors in an existing
  test (`property-42`) that every test run missed, because the test runner does not type-check. (2) A mutation
  check found two rules no test covered: an orbit must not change rotation when an earlier constraint has
  influence below 1, and an orbit placed before a `followPath` must not alter that follow's bookkeeping.
  (3) A break-test Kiro suggested ("remove `typeof` alone") cannot fail because the two guards overlap.
- Change made because of it: task 3.11 (the one allowed edit to an existing test, a type-only change) and
  task 5.8 (two extra tests). Both are recorded in `.kiro/specs/orbit-around/tasks.md`.

### 2026-11-23 - constraint checklist (spec constraint-checklist)
- What Kiro did: wrote 14 requirements, a design and 9 task groups with 5 checkpoints, then
  `scripts/check-constraints.mjs` (321 lines), 66 tests, the hook `.kiro/hooks/constraint-checklist.json` and one line in `docs/adding-a-constraint.md`.
- Credits used: not measured separately. The spec and build, together with the setup-scripts requirements, design and tasks, cost 70.01 (see section 3).
- What went wrong or surprised me: the independent reviewer broke about 125 single lines in clean copies and
  found test gaps (a missing colon, a double-quoted type name, a missing `default` branch, whole-word matching, a script touching standard input). The hook's output did not always reach the agent.
- Change made because of it: tests added for each gap; the claim about the hook was reduced to "runs the check and may show the agent the result".

### 2026-11-23 - setup scripts (spec setup-scripts)
- What Kiro did: wrote 84 requirements, a design with 19 decisions and the tasks, then `scripts/setup.mjs` (291 lines), `scripts/setup.test.mjs` (71 tests), `setup.bat`, `setup.sh`, `.gitattributes` and a README "Quick start".
- Credits used: 21.86 for the implementation (see section 3).
- What went wrong or surprised me: design problems caught in review (see section 4); about 140 broken lines in total across both scripts found more test gaps; for the `node --test` step only the last 30 lines of output are shown.
- Change made because of it: design and tests edited; one README sentence tells readers to run the failing step's command by hand.

### 2026-11-24 to 2026-12-03 - Shot Rail (spec shot-rail, app in `apps/shot-rail`)
- What Kiro did: built the app task by task and wrote one entry per task in `apps/shot-rail/docs/build-notes.md` (the newest is Task 56, a prompt before a sample replaces several cameras). The subject car and the cameras are baked with `bake`, read with `evaluateEntity` and checked with `motionLinter`, using `followPath`, `orbitAround`, `aimAt` and a keyframed target. Six spikes (S1 to S6) came first. S6 chose one scene for all cameras (Outcome A). Tests: 59 files, 1052 passed (author's run, commit `09659d4`).
- Credits used: not measured separately (see section 3).
- What went wrong or surprised me: see the Shot Rail rows in section 4. The S5 timing was printed and not asserted; its latest recorded cold total was 116.66 ms against a 100 ms target (`build-notes.md`, "Spike results summary").
- Change made because of it: tests and rules corrected in the tasks named in section 4.

### 2026-11-26 to 2026-12-03 - Skeleton Bench (spec skeleton-bench, app in `apps/skeleton-bench`)
- What Kiro did: built the app task by task and wrote an entry per task in `apps/skeleton-bench/docs/build-notes.md`. Four orbit laps are baked once at load (`orbitAround` and `aimAt`) and blended with `lerp` and `slerp`. The tour uses `followPath` and `aimAt` with a keyframed target. The Pump text was approved by the author on 2026-11-26. Tests: 36 files, 325 passed (author's run, commit `d9206db`). The temporary files `src/render/stage-preview.*` were deleted by the author on 3 December 2026 because Kiro cannot delete files.
- Credits used: not measured separately (see section 3).
- What went wrong or surprised me: see the Skeleton Bench rows in section 4. The view-offset spike (S4) was checked by the author in a browser and passed; that was a manual answer, not an automated test.
- Change made because of it: unsupported claims and links removed from the catalogue text and `docs/sources.md`.

### 2026-12-04 - deploy (spec deploy)
- What Kiro did: wrote the workflow `.github/workflows/deploy-pages.yml` (builds and publishes on a push to `main` or by hand, and runs no tests) and the landing page `deploy/index.html`, and updated the documents. Task 4 of the spec has the author set Pages to the "GitHub Actions" source and run the first deploy. Tasks 1 to 4 of `.kiro/specs/deploy/tasks.md` are ticked on the author's report that the live site works. The landing page was restyled the same day from a design approved by the author (spec task 5).
- Credits used: not measured separately.
- What went wrong or surprised me: nothing was reported in the files read for this entry.
- Change made because of it: the README Live demo placeholders were replaced with the real addresses on 4 December 2026.

### 2026-12-03 to 2026-12-04 - repo docs (spec repo-docs)
- What Kiro did: rewrote the root `README.md` and `THIRD_PARTY.md` (approved by the author on 3 December 2026), updated `apps/shot-rail/README.md`, added `scripts/check-docs.mjs` with its tests (it checks the package versions in `THIRD_PARTY.md` against the lock files, and `setup.bat` does not run it), and on 4 December added `docs/building-an-app-on-pathkit.md`. Tasks 1 to 4, 6 and 7 are ticked. Task 5, the final check, is not.
- Credits used: not measured separately.
- What went wrong or surprised me: Kiro could not delete the two temporary files, so the author did it. The brief for the building-an-app guide gave `src/logic/pathkit.ts` as Skeleton Bench's re-export file; Kiro found the real name, `src/pathkit-api.ts`, by reading the code.
- Change made because of it: the guide uses the real file name.