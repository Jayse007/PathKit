# Implementation Plan: repo-docs

## Execution Rules

Read this section first. Then read only the current task.

- One task at a time, in list order. Each task is one hour or less.
- Kiro never runs commands. The User runs them from the folder named in the task and pastes the real output. Kiro reports counts only from pasted output and never marks a task done before the User has pasted passing output (or, for a document task, has approved the text).
- Commands the owner may be asked to run: `node --test scripts/check-docs.test.mjs` and `node scripts/check-docs.mjs` from the repository root; `npm.cmd test` and `npm.cmd run build` from `apps/skeleton-bench`. Nothing else is asked for.
- No test counts in any README. No new dependency, no new hex colour, nothing under `packages/pathkit`, no change to any source file of either app except the deletion in task 3.
- Neutral commit messages, for example "Update root README and third-party list".

## Tasks

- [x] 1. Write the root README.md and the root THIRD_PARTY.md (drafts for the User's approval)
  - Files it may touch: `README.md`, `THIRD_PARTY.md`.
  - Do: write both files to the content rules in `design.md`, using the facts table there. Show the full text of both to the User as plain text in the reply. List anything that could not be checked and every place where a file disagrees with what the User gave.
  - The User approves the text (or asks for changes). The files are not final until then.
  - Status: approved by the owner on 3 December 2026 with two edits to `THIRD_PARTY.md` (the totals are from a clean install on Windows, and the lock files list 103 and 110 packages because of 53 optional platform programs; no public file refers to "the User"). Both made.
  - _Requirements: 2.1 to 2.10, 3.1 to 3.9, 7.1 to 7.4_

- [x] 2. Update apps/shot-rail/README.md (Shot Rail task 51.2, approved by the User)
  - Files it may touch: `apps/shot-rail/README.md`.
  - Do: add the window-size line (1280 x 640 or larger); add one sentence that the car is drawn in code with baked shading and no scene light; add the sentence that the development server was tested by the Reviewer and works. Check that `npm.cmd ci` is the first step of "Run it" and that the PathKit repository, Kiroween 2026, Skeleton Crew and MIT line is there (both already are). No test counts.
  - Checkpoint: the owner reads the file. No command.
  - Status: written on 3 December 2026. Only the missing parts were added: the window-size line, the sentence about the baked shading and no scene light, and "The development server has been tested and works." The file already had `npm.cmd ci` first and the PathKit repository line, and has no "Kiro did not test the dev server" sentence. The word "Reviewer" is not used in the file.
  - _Requirements: 4.1 to 4.6_

- [x] 3. Delete the temporary files of Skeleton Bench
  - Files it may touch: `apps/skeleton-bench/src/render/stage-preview.*` (deletion only).
  - Do: look for the names `stage-preview` in `vite.config.ts`, `index.html`, every source file, every test and every script of `apps/skeleton-bench`, and tell the User what was found. If anything uses them, STOP and tell the User. If nothing does, delete the files.
  - Checkpoint: the owner runs `npm.cmd test` and then `npm.cmd run build` from `apps/skeleton-bench` and pastes both outputs. Expected: the same results as before the deletion (30 test files, 303 tests passed; build OK).
  - Status: the independent check found the files referenced only in `apps/skeleton-bench/docs/build-notes.md`; `vite.config.ts` and `index.html` were read and do not name them. Kiro cannot delete files (no terminal), so the owner deletes them; the one history line was added to `build-notes.md` ("deleted on 3 December 2026") and is true once they are deleted.
  - _Requirements: 5.1 to 5.4_

- [x] 4. Add the documents check as its own script (changed by the owner on 3 December 2026)
  - Files it may touch: new `scripts/check-docs.mjs` and `scripts/check-docs.test.mjs`; one added line in `.kiro/steering/windows-terminal.md`. NOT `scripts/check-constraints.mjs`, its test, `scripts/setup.mjs`, `setup.bat`, `setup.sh` or any `package.json`: `setup.bat` runs the constraint check, and a document check must not be able to fail a stranger's setup.
  - Write first (by hand): tests for `parseThirdPartyTables`, `lockVersions`, `checkPackages` and `runDocsChecker` (a version that differs, a package missing from a lock, a row naming several places, an unreadable lock, a table with no rows, a clean repository, a missing document, a loader that fails, the inputs not changed).
  - Then: the script, as in `design.md`.
  - Checkpoint: the owner runs `node --test scripts/check-docs.test.mjs` and `node scripts/check-docs.mjs` from the repository root and pastes both outputs.
  - Status: written on 3 December 2026, not run. The real check reads the version of each package in the real lock files, so a version in `THIRD_PARTY.md` that a lock does not have is reported.
  - _Requirements: 6.1 to 6.7_

- [ ] 5. Final check of the documents
  - Do: the owner runs the two commands of task 4 and `npm.cmd test` in each app, and pastes the outputs; Kiro reads the final text of each document once more against the requirements and lists what was not checked.
  - _Requirements: 1.1 to 1.6, 7.1 to 7.4_

- [x] 6. Write the guide to building an app on PathKit (added 4 December 2026)
  - Files it may touch: new `docs/building-an-app-on-pathkit.md`.
  - Do: write the six sections of `design.md` section 6. Check each library claim in `packages/pathkit/src` and name the file. Leave out what cannot be checked and list it.
  - Checkpoint: the owner reads the file. No command.
  - _Requirements: 8.1 to 8.6_

- [x] 7. Edit the guide on adding a constraint and the root README (added 4 December 2026)
  - Files it may touch: `docs/adding-a-constraint.md` (one new section), `README.md` (Live demo section and the `docs` lines of Layout).
  - Do: as in `design.md` section 7. Change nothing else in either file.
  - Checkpoint: the owner reads both files, and may run `node scripts/check-docs.mjs` from the repository root.
  - _Requirements: 8.1, 9.1 to 9.3_

- [ ] 8. Write the user guide (added 5 December 2026)
  - Files it may touch: new `docs/user-guide.md`.
  - Do: write the six sections of `design.md` section 8. Check every statement in the app files. Leave out what cannot be checked and list it.
  - Checkpoint: the owner reads the file. No command.
  - _Requirements: 10.1 to 10.7_

- [ ] 9. Refresh the Skeleton Bench README and add the guide links (added 5 December 2026)
  - Files it may touch: `apps/skeleton-bench/README.md`, `apps/shot-rail/README.md` (Live demo line and guide link only), `README.md` (one Layout line and one sentence under Live demo).
  - Do: as in `design.md` section 9. List every change in the Skeleton Bench README in the report.
  - Checkpoint: the owner reads the three files. No command.
  - _Requirements: 11.1 to 11.7_
