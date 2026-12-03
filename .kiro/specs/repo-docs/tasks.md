# Implementation Plan: repo-docs

## Execution Rules

Read this section first. Then read only the current task.

- One task at a time, in list order. Each task is one hour or less.
- Kiro never runs commands. The User runs them from the folder named in the task and pastes the real output. Kiro reports counts only from pasted output and never marks a task done before the User has pasted passing output (or, for a document task, has approved the text).
- Commands the User may be asked to run: `node --test scripts/check-constraints.test.mjs` and `node scripts/check-constraints.mjs --strict` from the repository root; `npm.cmd test` from `apps/shot-rail` and from `apps/skeleton-bench`. Nothing else is asked for.
- No test counts in any README. No Forbidden_Word (see requirements). No new dependency, no new hex colour, nothing under `packages/pathkit`, no change to any source file of either app except the deletion in task 3.
- Neutral commit messages, for example "Update root README and third-party list".

## Tasks

- [ ] 1. Write the root README.md and the root THIRD_PARTY.md (drafts for the User's approval)
  - Files it may touch: `README.md`, `THIRD_PARTY.md`.
  - Do: write both files to the content rules in `design.md`, using the facts table there. Show the full text of both to the User as plain text in the reply. List anything that could not be checked and every place where a file disagrees with what the User gave.
  - The User approves the text (or asks for changes). The files are not final until then.
  - Status: written on 3 December 2026, waiting for the User's approval. No command to run.
  - _Requirements: 2.1 to 2.11, 3.1 to 3.9, 7.1 to 7.4_

- [ ] 2. Update apps/shot-rail/README.md (Shot Rail task 51.2, approved by the User)
  - Files it may touch: `apps/shot-rail/README.md`.
  - Do: add the window-size line (1280 x 640 or larger); add one sentence that the car is drawn in code with baked shading and no scene light; add the sentence that the development server was tested by the Reviewer and works. Check that `npm.cmd ci` is the first step of "Run it" and that the PathKit repository, Kiroween 2026, Skeleton Crew and MIT line is there (both already are). No test counts.
  - Checkpoint: the User reads the file. No command.
  - _Requirements: 4.1 to 4.6_

- [ ] 3. Delete the temporary files of Skeleton Bench
  - Files it may touch: `apps/skeleton-bench/src/render/stage-preview.*` (deletion only).
  - Do: look for the names `stage-preview` in `vite.config.ts`, `index.html`, every source file, every test and every script of `apps/skeleton-bench`, and tell the User what was found. If anything uses them, STOP and tell the User. If nothing does, delete the files.
  - Checkpoint: the User runs `npm.cmd test` and then `npm.cmd run build` from `apps/skeleton-bench` and pastes both outputs. Expected: the same results as before the deletion (30 test files, 303 tests passed; build OK).
  - _Requirements: 5.1 to 5.3_

- [ ] 4. Add the documents check to scripts/check-constraints.mjs
  - Files it may touch: `scripts/check-constraints.mjs`, `scripts/check-constraints.test.mjs`.
  - Write first (by hand): tests for `listedPackages`, `lockEntries`, `checkThirdParty` and `checkReadme` (a listed package that is not in a lock; a Shipped_Package marked dev; each Forbidden_Word; "tests passed" and "12 tests"; a clean text gives no finding; the inputs are not changed).
  - Then: the functions and the runner section, as in `design.md`. Read the existing test file first; if an existing test fixes the whole text of the report, do not change its meaning: stop and ask.
  - Checkpoint: the User runs `node --test scripts/check-constraints.test.mjs` and `node scripts/check-constraints.mjs --strict` from the repository root and pastes both outputs.
  - _Requirements: 6.1 to 6.8_

- [ ] 5. Final check of the documents
  - Do: the User runs the two commands of task 4 and `npm.cmd test` in each app, and pastes the outputs; Kiro reads the final text of each document once more against the requirements and lists what was not checked.
  - _Requirements: 1.1 to 1.6, 7.1 to 7.4_
