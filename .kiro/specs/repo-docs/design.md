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

Rules: no test counts; no claim of a feature that is not built; each app is described only with what its own README states; no link that is not a path inside the Repository, except the two Placeholders.

### 2. `THIRD_PARTY.md` (root)

Sections in this order: a short summary (three lines: one Shipped_Package; the totals; the date and what was read); "Ships inside a built app" (a table with the columns Package, Version, Licence, Where, Use, and the one row `three`); "Build-time and test-time tools" (the same columns: `vite`, `vitest`, `typescript`, `@types/three`, `fast-check`, with a note under it that PathKit's `package.json` uses ranges and the Lock_Files resolve them); "Totals from a clean install, 29 November 2026"; "Fonts, images, icons, sounds, models and data"; "Facts and sources"; "Methods" (kept as it is); "Tools and inspiration" (kept as it is).

Rules: the first column is the exact npm name in backticks, so that the Docs_Check can read it; the Version column holds one exact version and nothing else; a range goes in the note, not in the cell. No version is written that no Lock_File contains. The Where column says PathKit, Shot Rail, Skeleton Bench or a mix.

### 3. `apps/shot-rail/README.md`

Edits only: a line that Shot Rail works best in a desktop window of 1280 x 640 or larger; one sentence that the car is drawn in code with baked shading and no scene light; the sentence about the development server (tested by the Reviewer and works). The rest stays. Because the file already has `npm.cmd ci` first and the PathKit repository line, those two requirements are met already; the check will show it.

### 4. Temporary files

First look for the names `stage-preview` and `render/stage-preview` in every file of `apps/skeleton-bench` that is not under `node_modules`, `dist` or the files themselves: `vite.config.ts`, `index.html`, every `*.ts`, `*.html`, `*.json`, `*.mjs` and the tests. Delete the files only when nothing matches. If something matches, stop and report the file and line.

### 5. The Docs_Check

It is its own pair of files, `scripts/check-docs.mjs` and `scripts/check-docs.test.mjs` (the owner's decision of 3 December 2026). It does not edit `scripts/check-constraints.mjs` or its test, because `setup.bat` runs those, and it is not run by `setup.bat`, `setup.sh` or `scripts/setup.mjs`, so a document check cannot fail a stranger's setup. Exported pure functions, each taking text and returning findings, so the tests need no real files:

- `parseThirdPartyTables(text)`: the rows of the package tables as `{ name, version, where }`. A row has at least five cells, a name in backticks first and one exact version (`1.2.3`) second.
- `lockVersions(lockText)`: a Map from package name to the Set of versions in one lock file (the name is what follows the last `node_modules/`).
- `checkPackages(rows, locks)`: a finding for each row and place whose lock lacks the package or has another version; a finding for a row with no known place, a missing or unreadable lock, and for no rows at all.
- `runDocsChecker(load)`: runs everything on what `load` returns, never throws, returns `{ text, code }`; `node scripts/check-docs.mjs` prints the text and sets the exit code (1 on any finding).

The "Where" cell names the places (PathKit, Shot Rail, Skeleton Bench); the matching lock files are `packages/pathkit/package-lock.json`, `apps/shot-rail/package-lock.json` and `apps/skeleton-bench/package-lock.json`. The only document read is the root `THIRD_PARTY.md`, together with the three lock files. The check compares versions only, not licences, totals or prose.

The two commands are added to `.kiro/steering/windows-terminal.md` as one line, the way the setup commands are.

### 6. `docs/building-an-app-on-pathkit.md` (added 4 December 2026)

Sections in this order: "What PathKit is and is not" (3 to 5 sentences); "How an app gets PathKit" (the two re-export files, `apps/shot-rail/src/logic/pathkit.ts` and `apps/skeleton-bench/src/pathkit-api.ts`, and `packages/pathkit/src/index.ts`); "The recipe" (five steps, each with a one-line reason, and one code sample); "Patterns the two apps use" (each names an app file); "Limits" (each names a source file in `packages/pathkit/src`); "Where next".

Rules: the code sample keeps the scene the owner gave and uses the import form of the apps. The outputs under it are the ones the owner got by running the library on 4 December 2026. The "car at frame 120" output is left out because the owner's run used a longer scene. No timing is given. The words "plug-in", "drop-in", "one file" and "easy" are not used.

### 7. Small edits (added 4 December 2026)

`docs/adding-a-constraint.md`: one new section, "What this guide does not cover", before "Checklist for the next constraint". `README.md`: the Live demo section and two lines under `docs` in the Layout list. Nothing else changes in either file.

### 8. `docs/user-guide.md` (added 5 December 2026)

Sections in this order: "Before you start" (desktop browser, window size from `layout-rules.ts` in Shot Rail, WebGL, no sign-in, what is stored, the live addresses from `README.md`); "Shot Rail in about two minutes" (numbered steps, each with what to do and what you will see); "Skeleton Bench in about two minutes" (the same style); "Keyboard keys" (one table per app); "If something looks wrong" (only problems the code deals with); "What the two apps are for" (two or three sentences each and a link to `docs/building-an-app-on-pathkit.md`).

Rules: each statement is checked in the app files (Shot Rail: `index.html`, `src/main.ts`, `src/view/*.ts`, `src/logic/key-map.ts`, `src/logic/storage.ts`; Skeleton Bench: `index.html`, `src/main.ts`, `src/state.ts`, `src/ui/*.ts`, `src/logic/*.ts`). The words are the ones on the screen. What cannot be checked in code is left out and reported. No count of tests, no timing, no colour value, no claim about real footage or real machines.

### 9. README edits (added 5 December 2026)

`apps/skeleton-bench/README.md`: changed only where the code or the screen texts prove it wrong or out of date (Look names, the install command, the Tour, the Inspector, Move mode, the stored keys), plus a "Live demo" line and a link to the guide. "Honest limits" keeps its lines unless one is untrue. `apps/shot-rail/README.md`: a "Live demo" line and a link to the guide, nothing else. `README.md`: `docs/user-guide.md` in the Layout list and one sentence under "Live demo".

## Out of scope

Deployment and the two live addresses (the deploy task). The `docs` folders of the apps. Any change to a source file. Re-counting the licences of the lock files. A check of the Live demo Placeholders (they are meant to stay until the deploy task).
