# Design Document: repo-docs

This design is only a list of the files and their content rules. There is no architecture: the spec writes documents, deletes two temporary files and adds one text check.

## Facts read from the repository (3 December 2026)

These are the sources the documents may use. Each was read from a file, not remembered.

| Fact | Where it was read |
| --- | --- |
| The Repository has no root `package.json` and no root lock file. The three installs are `packages/pathkit`, `apps/shot-rail` and `apps/skeleton-bench`. | the folders |
| PathKit dev packages: `fast-check` range `^4.0.0`, resolved 4.10.2; `vitest` range `^3.2.0`, resolved 3.2.7; `vite` 7.3.8 is in its lock as a dependency of Vitest. PathKit has no `typescript` dependency. | `packages/pathkit/package.json`, `packages/pathkit/package-lock.json` |
| Both apps pin exact versions: `three` 0.187.0 (runtime), `@types/three` 0.187.0, `typescript` 5.9.3, `vite` 7.3.8, `vitest` 3.2.7 (all development). | `apps/*/package.json`, root entry of `apps/*/package-lock.json` |
| In both app locks, `node_modules/three` is version 0.187.0, licence MIT, and has no `"dev": true` (so it is the only runtime package). `typescript` is 5.9.3, Apache-2.0, dev. `vite` is 7.3.8, MIT, dev. | `apps/shot-rail/package-lock.json` (all four read), `apps/skeleton-bench/package-lock.json` (`three` read) |
| The three Apache-2.0 packages of an app lock include `typescript`, `expect-type` (a Vitest dependency, seen in the PathKit lock) and `@dimforge/rapier3d-compat` (dev, seen in the Shot Rail lock). | the three locks, partly read |
| Vite sets the base paths `/PathKit/shot-rail/` and `/PathKit/skeleton-bench/`. Both configs keep the Three.js licence comment at the end of the bundle (`legalComments: 'eof'`). | `apps/*/vite.config.ts` |
| The existing root files: `README.md` (stale status), `THIRD_PARTY.md` (library test tools only, last checked 2026-11-20), `LICENSE` (MIT, Copyright (c) 2026 Jayse007). `setup.bat` runs `node scripts\setup.mjs`. | the files |
| `apps/shot-rail/README.md` already has `npm.cmd ci` as its first command, already has the line about the PathKit repository, Kiroween 2026, Skeleton Crew and MIT, and does not contain the sentence "Kiro did not test the dev server". | the file |
| `apps/skeleton-bench/src/render/stage-preview.ts` exists and its first line says it is a temporary page. Whether anything imports it is NOT yet checked. | the file |

The totals of the clean install of 29 November 2026 (52 for PathKit, 59 for each app, with the licence split) are the User's, not recounted from the lock files.

## Files and their content rules

### 1. `README.md` (root)

Sections in this order: title and one-sentence summary (what the Repository holds, Kiroween 2026, Skeleton Crew, MIT); "What is in this repository" (three short entries: PathKit, Shot Rail, Skeleton Bench); "Live demo" (two Placeholders in the form `[to be filled in by the deploy task]`); "Run the demo apps" (the four commands in a code block, run from the app folder, with `npm.cmd` for Windows PowerShell and `npm` elsewhere, the dev page paths, the Shot Rail window size); "Run the PathKit checks" (`setup.bat`, `sh setup.sh`, what they do and do not do, the commands to run a failing step by hand, Node.js 24); "Layout" (the real folders and files); "Built with Kiro" (specs, steering, hooks in `.kiro`); "Third-party software" (one sentence and a pointer); "Originality"; "Licence".

Rules: no test counts; none of the Forbidden_Words; no claim of a feature that is not built; each app is described only with what its own README states; no link that is not a path inside the Repository, except the two Placeholders.

### 2. `THIRD_PARTY.md` (root)

Sections in this order: a short summary (three lines: one Shipped_Package; the totals; the date and what was read); "Ships inside a built app" (a table with the columns Package, Version, Licence, Where, Use, and the one row `three`); "Build-time and test-time tools" (the same columns: `vite`, `vitest`, `typescript`, `@types/three`, `fast-check`, with a note under it that PathKit's `package.json` uses ranges and the Lock_Files resolve them); "Totals from a clean install, 29 November 2026"; "Fonts, images, icons, sounds, models and data"; "Facts and sources"; "Methods" (kept as it is); "Tools and inspiration" (kept as it is).

Rules: the first column is the exact npm name in backticks, so that the Docs_Check can read it; the Version column holds one exact version and nothing else; a range goes in the note, not in the cell. No version is written that no Lock_File contains. The Where column says PathKit, Shot Rail, Skeleton Bench or a mix.

### 3. `apps/shot-rail/README.md`

Edits only: a line that Shot Rail works best in a desktop window of 1280 x 640 or larger; one sentence that the car is drawn in code with baked shading and no scene light; the sentence about the development server (tested by the Reviewer and works). The rest stays. Because the file already has `npm.cmd ci` first and the PathKit repository line, those two requirements are met already; the check will show it.

### 4. Temporary files

First look for the names `stage-preview` and `render/stage-preview` in every file of `apps/skeleton-bench` that is not under `node_modules`, `dist` or the files themselves: `vite.config.ts`, `index.html`, every `*.ts`, `*.html`, `*.json`, `*.mjs` and the tests. Delete the files only when nothing matches. If something matches, stop and report the file and line.

### 5. The Docs_Check

It extends `scripts/check-constraints.mjs` (the User's decision). New exported pure functions, each taking text and returning findings, so that `scripts/check-constraints.test.mjs` can test them without files:

- `listedPackages(thirdPartyText)`: the rows of the two tables as `{ name, version, shipped }`, read from the first two columns (a row whose first cell is an npm name in backticks).
- `lockEntries(lockText)`: a map from package name to `{ version, dev }` read from the `node_modules/<name>` entries of one lock file (as JSON).
- `checkThirdParty(thirdPartyText, lockTexts)`: a finding for each listed package and version that no lock has, and for each Shipped_Package that a lock marks as `dev`.
- `checkReadme(name, text)`: a finding for each Forbidden_Word, and for "tests passed" or a number followed by "tests".

The runner reads the files in `readSources`-style code (one new function) and prints one more section of the report: `docs-check: N findings` or `docs-check: OK`. In `--strict` mode a finding makes the exit code 1, like the constraint check.

**Decision to confirm, because the rules allow the User only two commands for this script:** the Docs_Check is added to the same run, so `node scripts/check-constraints.mjs --strict` and `node --test scripts/check-constraints.test.mjs` stay the only commands. The risk is the existing test file: if a test there compares the whole text of `runChecker`, adding a section breaks it. Task 4 reads that test file first; if it fixes the whole text, the design is to add the new section in a separate exported function and call it from the same command line entry, and to change the existing test as little as possible. If that cannot be done without changing the meaning of an existing test, task 4 stops and asks.

## Out of scope

Deployment and the two live addresses (the deploy task). The `docs` folders of the apps. Any change to a source file. Re-counting the licences of the lock files. A check of the Live demo Placeholders (they are meant to stay until the deploy task).
