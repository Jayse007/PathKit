# Requirements Document: repo-docs

## Introduction

A stranger who opens the repository should see a true and complete picture of it, and no licence or third-party term should be missing. Today the root `README.md` is stale (it says the demo apps are not built), the root `THIRD_PARTY.md` lists only the PathKit library's test tools, and a temporary preview page is left in Skeleton Bench.

This is a separate spec because Shot Rail Requirements 1.6 and 1.7 forbid the Shot Rail spec from changing files at the root of the repository. It follows the same workflow as the other specs (requirements, design, tasks) and is kept small. It writes documents and one check. It adds no feature to PathKit or to either app.

Decided by the owner on 3 December 2026: the content below; that the Shot Rail README task (Shot Rail task 51.2) is approved and is done here; that the Live demo links stay as marked placeholders until the deploy task fills them in; that the documents check is its own pair of files, `scripts/check-docs.mjs` and `scripts/check-docs.test.mjs`, and does NOT edit `scripts/check-constraints.mjs` or its test, because `setup.bat` runs those and a document check must not be able to fail a stranger's setup. Public files do not refer to "the User" or "the Reviewer".

## Glossary

- **Repository**: the PathKit repository.
- **PathKit**: the motion library in `packages/pathkit`.
- **Shot_Rail**: the demo app in `apps/shot-rail`.
- **Skeleton_Bench**: the demo app in `apps/skeleton-bench`.
- **Root_README**: `README.md` at the root of the Repository.
- **Root_Third_Party**: `THIRD_PARTY.md` at the root of the Repository.
- **App_READMEs**: `apps/shot-rail/README.md` and `apps/skeleton-bench/README.md`.
- **Lock_Files**: `packages/pathkit/package-lock.json`, `apps/shot-rail/package-lock.json` and `apps/skeleton-bench/package-lock.json`.
- **Shipped_Package**: a third-party package whose code is inside a built app.
- **Tool_Package**: a third-party package used only to build, type-check or test, never inside a built app.
- **Placeholder**: text that marks a value to be filled in later, written so that nobody can mistake it for a real value.
- **Docs_Check**: the check added by Requirement 6.
- **Temporary_Files**: the files `apps/skeleton-bench/src/render/stage-preview.*`.

## Requirements

### Requirement 1: Scope and safety

**User Story:** As the owner, I want these changes limited to documents and one check, so that nothing in the working code can break.

#### Acceptance Criteria

1. THE repo-docs spec SHALL change only these files: `README.md`, `THIRD_PARTY.md`, `apps/shot-rail/README.md`, the Temporary_Files (by deleting them), one added line in `apps/skeleton-bench/docs/build-notes.md`, the new files `scripts/check-docs.mjs` and `scripts/check-docs.test.mjs`, one added line in `.kiro/steering/windows-terminal.md`, and the files of `.kiro/specs/repo-docs`. It SHALL NOT change `scripts/check-constraints.mjs`, `scripts/check-constraints.test.mjs`, `scripts/setup.mjs`, `setup.bat`, `setup.sh` or any `package.json`.
2. THE repo-docs spec SHALL NOT change any file under `packages/pathkit`.
3. THE repo-docs spec SHALL NOT change any source, test, HTML or configuration file of Shot_Rail or Skeleton_Bench, except the deletion in Requirement 5.
4. THE repo-docs spec SHALL NOT add a dependency to any `package.json` or any Lock_File.
5. THE repo-docs spec SHALL NOT add a colour value (a hex colour) to any file.
6. THE repo-docs spec SHALL NOT add a font, an image, an icon file, a sound, a model file or a dataset.

### Requirement 2: The root README

**User Story:** As a stranger who opens the repository, I want a README that tells me what is here and how to run it, so that I can try it in minutes.

#### Acceptance Criteria

1. THE Root_README SHALL NOT contain the stale status text (the "work in progress" paragraph and the sentence that the demo apps are not built).
2. THE Root_README SHALL say that the Repository holds PathKit, Shot_Rail and Skeleton_Bench, that it was built for Kiroween 2026 in the Skeleton Crew category, and that the licence is MIT.
3. THE Root_README SHALL say in plain words what PathKit does, what Shot_Rail does and what Skeleton_Bench does, and SHALL claim only what is built.
4. THE Root_README SHALL give, for each demo app, the commands `npm.cmd ci`, `npm.cmd test`, `npm.cmd run dev` and `npm.cmd run build`, and SHALL say that they are run from the app folder.
5. THE Root_README SHALL say how to run the PathKit checks with `setup.bat` (Windows) and `setup.sh` (macOS and Linux).
6. THE Root_README SHALL say that Shot_Rail works best in a desktop window of 1280 x 640 or larger.
7. THE Root_README SHALL have a "Live demo" section with one Placeholder for the Shot_Rail address and one for the Skeleton_Bench address, each clearly marked as to be filled in by the deploy task.
8. THE Root_README SHALL have a short "Built with Kiro" section that points to the `.kiro` folder and names its specs, steering and hooks.
9. THE Root_README SHALL contain no count of tests.
10. THE Root_README SHALL be shown to the User as plain text and approved by the User before it is final.

### Requirement 3: The root THIRD_PARTY file

**User Story:** As a reviewer, I want one list of every third-party term, so that I can check the licences without opening each folder.

#### Acceptance Criteria

1. THE Root_Third_Party SHALL list the Shipped_Packages in one table, separate from the Tool_Packages, each with its name, version, licence and use.
2. THE Root_Third_Party SHALL list `three` 0.187.0 (MIT) as the only Shipped_Package.
3. THE Root_Third_Party SHALL list the Tool_Packages in a second table with name, version, licence and use: `vite` 7.3.8, `vitest` 3.2.7, `typescript` 5.9.3, `fast-check`, and `@types/three` 0.187.0.
4. THE Root_Third_Party SHALL write each version exactly as the Lock_Files give it, and SHALL say where a `package.json` gives a range instead of an exact version.
5. THE Root_Third_Party SHALL state the totals of the User's clean install of 29 November 2026: PathKit 52 packages (48 MIT, 2 ISC, 1 BSD-3-Clause, 1 Apache-2.0), and each demo app 59 packages (53 MIT, 3 Apache-2.0, 2 ISC, 1 BSD-3-Clause), none with a copyleft licence, and only `three` inside a built app.
6. THE Root_Third_Party SHALL state that the apps use the system font stack and contain no font file, image file, icon file, sound, model file or dataset.
7. THE Root_Third_Party SHALL state that the built files keep the Three.js licence notice at their end.
8. THE Root_Third_Party SHALL keep the sections that already exist for published methods, Kiro and the studied project, and SHALL add a section on the facts and sources of the apps with a pointer to the `THIRD_PARTY.md` of each app and to each app's `docs/sources.md`.
9. THE Root_Third_Party SHALL be shown to the User as plain text and approved by the User before it is final.

### Requirement 4: The Shot_Rail README

**User Story:** As a first-time reader of the Shot_Rail folder, I want true run instructions and the right window size, so that the app works on the first try.

#### Acceptance Criteria

1. THE Shot_Rail README SHALL list `npm.cmd ci` as the first step of "Run it".
2. THE Shot_Rail README SHALL state that the development server was tested by the Reviewer and works, and SHALL NOT contain the sentence "Kiro did not test the dev server".
3. THE Shot_Rail README SHALL say that Shot_Rail is part of the PathKit repository, built for Kiroween 2026 (Skeleton Crew), MIT licence.
4. THE Shot_Rail README SHALL say that the app works best in a desktop window of 1280 x 640 or larger.
5. THE Shot_Rail README SHALL say in one sentence that the car is drawn in code with its shading baked into the colours and no scene light.
6. THE Shot_Rail README SHALL contain no count of tests.

### Requirement 5: The temporary files

**User Story:** As the owner, I want leftover preview files gone, so that the repository holds only what the app uses.

#### Acceptance Criteria

1. BEFORE the Temporary_Files are deleted, THE repo-docs spec SHALL check that no file of Skeleton_Bench imports or names them, including `vite.config.ts`, every test, every HTML file and every script.
2. IF anything imports or names a Temporary_File, THEN THE repo-docs spec SHALL stop and tell the User what does, and SHALL NOT delete it.
3. WHEN nothing imports or names the Temporary_Files, THE repo-docs spec SHALL delete `apps/skeleton-bench/src/render/stage-preview.*`.
4. WHERE the Temporary_Files are named in `apps/skeleton-bench/docs/build-notes.md`, THE repo-docs spec SHALL keep those notes as history and add one line saying they were deleted on 3 December 2026.

### Requirement 6: The documents check

**User Story:** As the owner, I want a check that fails when the documents drift from the lock files, so that the third-party list stays true.

#### Acceptance Criteria

1. THE Docs_Check SHALL be the new file `scripts/check-docs.mjs`, with its tests in `scripts/check-docs.test.mjs`, written by hand before the code.
2. THE Docs_Check SHALL read the Root_Third_Party and the Lock_Files as text.
3. IF a package named in the package tables of the Root_Third_Party is not in the Lock_File of every place its "Where" cell names, with the stated version, THEN THE Docs_Check SHALL fail and name the package, the version and the Lock_File.
4. IF the package tables of the Root_Third_Party have no readable row, or the Root_Third_Party or a Lock_File is missing, THEN THE Docs_Check SHALL fail and say so.
5. THE Docs_Check SHALL NOT be run by `setup.bat`, `setup.sh` or `scripts/setup.mjs`, so that it cannot fail a stranger's setup.
6. THE Docs_Check SHALL add no dependency, SHALL only read files, SHALL NOT change any file and SHALL NOT use the network.
7. THE steering file `.kiro/steering/windows-terminal.md` SHALL allow the two commands `node --test scripts/check-docs.test.mjs` and `node scripts/check-docs.mjs`, in the way the setup commands are allowed.

### Requirement 7: Truth

**User Story:** As a judge, I want every claim in the documents to be true, so that I can trust them.

#### Acceptance Criteria

1. THE documents written by this spec SHALL state only what is built and what was checked.
2. THE documents written by this spec SHALL say "not checked" for anything the author could not check.
3. WHERE a version, a count or a licence is given, THE documents SHALL take it from a Lock_File or from the User's recorded clean install, and SHALL say which.
4. THE documents SHALL use plain words and short sentences.

### Requirement 8: The guide to building an app on PathKit (added 4 December 2026)

**User Story:** As a developer who wants to use PathKit in an app, I want one guide that shows the steps and the limits, so that I know what PathKit can and cannot do before I start.

#### Acceptance Criteria

1. THE repo-docs spec SHALL add the new file `docs/building-an-app-on-pathkit.md` and SHALL make one small edit to `docs/adding-a-constraint.md` (a section "What this guide does not cover"). Requirement 1.1 is extended by these two files and by the README edits of Requirement 9.
2. THE guide SHALL explain what PathKit is and is not, how an app gets it (re-export file, no npm package), a five-step recipe with a code sample, the patterns of the two apps, the limits and where to read next.
3. EVERY claim about the library in the guide SHALL be checked in `packages/pathkit/src` and SHALL name the file. A claim that cannot be checked SHALL be left out and reported.
4. THE guide SHALL give a measured figure for how long anything takes only when a build-notes file holds one, and SHALL quote that file. THE guide SHALL define each technical word the first time it appears.
5. THE guide SHALL show outputs only if they were produced by running the library. A line that was not checked on the exact sample SHALL be left out.
6. THE guide SHALL NOT change any file under `packages/pathkit`, any test, any `package.json`, `scripts/` or `.github/`.

### Requirement 9: README links (added 4 December 2026)

**User Story:** As a stranger, I want the live links and the guides in the README, so that I can open the apps and find the guides.

#### Acceptance Criteria

1. THE Root_README SHALL replace the two Live demo Placeholders with the two addresses `https://jayse007.github.io/PathKit/shot-rail/` and `https://jayse007.github.io/PathKit/skeleton-bench/`, and SHALL say that a landing page with both apps is at `https://jayse007.github.io/PathKit/` and that the apps need a desktop browser. This replaces Requirement 2.7 for the addresses.
2. THE Layout list of the Root_README SHALL name `docs/building-an-app-on-pathkit.md` and `docs/adding-a-constraint.md` under `docs`.
3. THE Root_README SHALL change in no other way.

### Requirement 10: The user guide (added 5 December 2026)

**User Story:** As a judge or a visitor who has never seen either app and has three minutes, I want one short guide that shows what to do first and what I will see, so that I can try both apps without guessing.

#### Acceptance Criteria

1. THE repo-docs spec SHALL add the new file `docs/user-guide.md`, about 120 lines, with these sections in this order: before you start; Shot Rail in about two minutes; Skeleton Bench in about two minutes; keyboard keys; if something looks wrong; what the two apps are for. Requirement 1.1 is extended by this file.
2. EVERY statement in the guide about what a control does or what a screen shows SHALL be checked in the code of the app (the source files, `index.html`, the hint texts and the About texts). A statement that cannot be checked SHALL be left out and reported.
3. THE guide SHALL use the words that are on the screen for each control, not the names used in the code.
4. THE keyboard tables SHALL be taken from `apps/shot-rail/src/logic/key-map.ts` and `apps/skeleton-bench/src/ui/input.ts`.
5. THE guide SHALL describe only what is in the Repository today, in plain English and short sentences, and SHALL NOT use the words "easy", "simply" or "just". It SHALL define each technical word the first time it appears, in one line.
6. THE guide SHALL link to `docs/building-an-app-on-pathkit.md` for how PathKit drives the apps.
7. THE guide SHALL NOT change any source, test, `package.json`, lock file, file in `scripts/` or file in `.github/`.

### Requirement 11: README refresh and links to the guide (added 5 December 2026)

**User Story:** As a stranger, I want each app README to be true and to point to the live app and the guide, so that I can trust it and find the guide.

#### Acceptance Criteria

1. THE Skeleton Bench README SHALL be compared with the current code and screen texts, and SHALL change only where it is proved wrong or out of date. Every change SHALL be listed in the report.
2. THE Skeleton Bench README SHALL give the names that are on the screen for the two Looks ("Clean" and "Skeleton"), and SHALL keep the code names only where it explains the stored value.
3. THE Skeleton Bench README SHALL add a "Live demo" line with `https://jayse007.github.io/PathKit/skeleton-bench/` and a link to `docs/user-guide.md`.
4. THE Skeleton Bench README SHALL keep the content of "Honest limits" unless a line is no longer true. A limit SHALL NOT be deleted to make the README look better.
5. THE Shot Rail README SHALL get only a "Live demo" line with `https://jayse007.github.io/PathKit/shot-rail/` and a link to `docs/user-guide.md`, and SHALL change in no other way.
6. THE Root_README SHALL name `docs/user-guide.md` in the `docs` list of "Layout" and SHALL add under "Live demo" the sentence "New here? Read docs/user-guide.md." as a link, and SHALL change in no other way.
7. Requirement 1.1 is extended by the three README edits of this requirement.
