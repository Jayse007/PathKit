# Requirements Document

## Introduction

repo-docs brings the two files at the root of the repository, `README.md` and `THIRD_PARTY.md`, in line with the project as it is now. A judge opens these files first, so every statement in them must be true and checkable. The PathKit library is finished. Two demo apps, `apps/shot-rail` and `apps/skeleton-bench`, use it. Nothing is deployed.

This spec changes documents only. It follows the steering files in `.kiro/steering` and the workflow rules for this project.

## Glossary

- **Root_Readme**: `README.md` at the repository root.
- **Root_Third_Party**: `THIRD_PARTY.md` at the repository root.
- **Library**: `packages/pathkit`.
- **Shot_Rail**: the demo app in `apps/shot-rail`.
- **Skeleton_Bench**: the demo app in `apps/skeleton-bench`.
- **App_Readme**: the `README.md` inside an app folder.
- **App_Third_Party**: the `THIRD_PARTY.md` inside an app folder.
- **Reviewer_Facts**: the version, licence and package-count facts in Requirement 3, checked by the Reviewer on 29 November 2026. They are used as given and are not re-checked.
- **Protected_Paths**: `packages/`, `apps/`, `scripts/`, `.kiro/hooks`, `.kiro/steering`, every `package.json`, every `package-lock.json`, and `LICENSE`.

## Requirements

### Requirement 1: Scope

**User Story:** As the project owner, I want the work limited to two documents, so that nothing that works is broken.

#### Acceptance Criteria

1. THE work SHALL change only Root_Readme and Root_Third_Party, and SHALL create files only in `.kiro/specs/repo-docs/`.
2. BEFORE changing anything in the Protected_Paths, Kiro SHALL stop and ask the user.
3. Kiro SHALL run no command. Kiro SHALL state in its report what it did not check.
4. WHEN a statement in either document depends on a file Kiro has not read with read_file, Kiro SHALL read that file first or leave the statement out.

### Requirement 2: README.md

**User Story:** As a judge, I want the README to describe what exists today, so that I can trust it and run it.

#### Acceptance Criteria

1. THE Root_Readme first paragraph SHALL keep its meaning: a small, dependency-free TypeScript library; things follow paths and aim at targets; it bakes motion into frames and checks it; built for Kiroween 2026, Skeleton Crew category.
2. THE Root_Readme SHALL replace the "Status: work in progress" text with a statement that the Library is finished and tested. It SHALL name what the Library does: vector and quaternion maths, curves, constant-speed travel along a path, rotation-minimizing frames, scene validation, baking, evaluation, and a motion linter. It SHALL state that two demo apps use the Library: Shot Rail (`apps/shot-rail`, a camera-planning tool with a car, cameras, a timeline and motion checks) and Skeleton Bench (`apps/skeleton-bench`, a 3D equipment workbench). Each app SHALL have a link to its own App_Readme. THE Root_Readme SHALL contain no test count and no task count.
3. THE Root_Readme SHALL contain no live-demo link, no deploy claim and no invented URL.
4. THE Root_Readme run section SHALL keep the PathKit quick start (`.\setup.bat` or `sh setup.sh`) exactly as it is, and SHALL add that setup installs only the Library. For each demo app it SHALL give these steps, run from that app's folder in PowerShell: `npm.cmd ci` (once), `npm.cmd test`, `npm.cmd run build`.
5. THE Root_Readme layout section SHALL add `apps/shot-rail` and `apps/skeleton-bench`. It SHALL list every folder that exists in `.kiro/specs` with one line each. Each line SHALL be based on the first line of that folder's `requirements.md`, read by Kiro, not guessed.
6. THE Root_Readme "How it was built" section SHALL be kept, with an added statement that each demo app has its own spec in `.kiro/specs` and was built from it with Kiro.
7. THE Root_Readme SHALL keep the Originality section, the Licence section and the sentence "Tested with Node.js 24." unchanged.

### Requirement 3: THIRD_PARTY.md

**User Story:** As a judge, I want an accurate list of outside materials and licences, so that I can see nothing is hidden.

#### Acceptance Criteria

1. THE Root_Third_Party SHALL set "Last checked: 2026-11-29".
2. THE Root_Third_Party Library section SHALL state that the packages are development only and nothing is shipped. It SHALL list fast-check 4.10.2 (MIT), Vitest 3.2.7 (MIT) and Vite 7.3.8 (MIT, installed by Vitest). It SHALL state that `npm ci` installs 52 packages: 48 MIT, 2 ISC, 1 BSD-3-Clause, 1 Apache-2.0, and none copyleft.
3. THE Root_Third_Party demo-apps section SHALL state that `apps/shot-rail` and `apps/skeleton-bench` use the same packages: three 0.187.0 (MIT, the only package inside the built app), @types/three 0.187.0 (MIT), Vite 7.3.8 (MIT), Vitest 3.2.7 (MIT) and TypeScript 5.9.3 (Apache-2.0, build and test only). It SHALL state that `npm ci` installs 59 packages in each app: 53 MIT, 3 Apache-2.0, 2 ISC, 1 BSD-3-Clause, and none copyleft.
4. THE Root_Third_Party SHALL state that each app's App_Third_Party has its facts-and-sources list, and SHALL link both files.
5. THE Root_Third_Party fonts, images, icons, sounds and datasets section SHALL state that both apps use the system font stack (no web font, no outside request) and that no image, icon, sound, model file or dataset is used in either app. It SHALL keep the rule that any addition is listed with its licence before use.
6. THE Root_Third_Party SHALL keep the Methods section and the Tools and inspiration section unchanged.
7. THE Root_Third_Party SHALL use the Reviewer_Facts as given and SHALL NOT claim that Kiro checked them.
