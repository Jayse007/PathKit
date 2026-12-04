# Requirements Document

## Introduction

Both demo apps, Shot Rail and Skeleton Bench, are published on GitHub Pages as sub-paths of one site, by a GitHub Actions workflow. The site root has a small landing page. This spec touches no file under `packages/pathkit` and no app source folder. It adds no dependency and holds no secret or token.

## Requirements

### Requirement 1: Workflow triggers

**User Story:** As the maintainer, I want the site to publish on a push to `main` or by hand, so that I control when it changes.

1. WHEN a commit is pushed to `main`, THE workflow SHALL start.
2. WHEN the maintainer starts the workflow by hand (`workflow_dispatch`), THE workflow SHALL start.
3. WHILE a publish run is in progress, THE workflow SHALL let it finish and queue a later run in the `pages` concurrency group instead of cancelling it.

### Requirement 2: Build

**User Story:** As the maintainer, I want both apps built from their lock files, so that the site uses the versions I tested.

1. THE build job SHALL run with `contents: read` permission only.
2. THE build job SHALL use Node.js 24 and cache npm downloads keyed on the two app lock files.
3. THE build job SHALL, for Shot Rail and then for Skeleton Bench, run `npm ci` and then `npm run build` in the app folder.
4. THE workflow SHALL NOT run the tests or the type check. A comment at the top of the file SHALL say so in one line.
5. THE workflow SHALL use only `actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-pages-artifact@v3` and `actions/deploy-pages@v4`.

### Requirement 3: Site layout

**User Story:** As a visitor, I want each app and a landing page at stable addresses.

1. THE build job SHALL assemble a folder `_site` with `shot-rail` (a copy of `apps/shot-rail/dist`), `skeleton-bench` (a copy of `apps/skeleton-bench/dist`) and `index.html` (a copy of `deploy/index.html`).
2. THE build job SHALL upload `_site` as the Pages artifact.

### Requirement 4: Deploy

**User Story:** As the maintainer, I want the publish step to hold only the permissions it needs.

1. THE deploy job SHALL start only after the build job succeeds.
2. THE deploy job SHALL have `pages: write` and `id-token: write` permission.
3. THE deploy job SHALL use the `github-pages` environment, with the page address from the step with id `deployment` as its url.

### Requirement 5: Landing page

**User Story:** As a visitor, I want a plain page that leads to both apps.

1. THE landing page `deploy/index.html` SHALL be static HTML with inline CSS, and SHALL have no script, no external request, no font file and no image file. An inline SVG drawing is allowed as decoration, and it SHALL be hidden from assistive technology (`aria-hidden="true"`).
2. THE landing page SHALL have `lang="en"`, the title "PathKit demo apps" and one `h1`, "Things that follow the plan."
3. THE landing page SHALL link to `shot-rail/` and `skeleton-bench/` with relative addresses, SHALL link to the repository, and SHALL give each app one plain sentence that agrees with the root `README.md`.
4. THE landing page SHALL show the line "Built for Kiroween 2026, Skeleton Crew. MIT licence." followed by "The apps need a desktop browser."
5. THE landing page SHALL use only these colours: paper `#f3f0e8`, card `#fbf9f3`, ink `#14213d`, muted `#34425f`, rust text `#a8390a`, rust drawing `#c2410c`, blue `#0b6e99`. Text colour pairs SHALL have a contrast ratio of at least 4.5 to 1 (computed by the reviewer: ink on paper 14.0, muted on paper 8.8, rust on paper 5.7, blue on paper 5.0, paper on ink 14.0).
6. WHEN a link has keyboard focus, THE landing page SHALL show a 3 px outline in the ink colour.
7. THE landing page SHALL be readable at 320 px width with no horizontal scrolling, and SHALL show the drawing only at 1000 px width and above. WHEN the browser window is 1000 px wide or more and at least 560 px high, THE landing page SHALL fit in the window without vertical scrolling.
8. THE landing page SHALL have no animation. The only motion is a 2 px lift of a button on hover, and only when the visitor has not asked for reduced motion.
9. THE `deploy` folder SHALL NOT be described as an app.

### Requirement 6: Documents

1. THE root `THIRD_PARTY.md` SHALL list the four actions in a bullet list named "Build services", with their licence, and SHALL say that they run on GitHub's servers at build time and that nothing from them ships inside an app. The list SHALL NOT be a table row.
2. THE "Last checked" date of `THIRD_PARTY.md` SHALL be current.
3. `docs/build-notes.md` SHALL record what was done and what could not be checked.
4. THE two live-demo placeholders in `README.md` SHALL stay unchanged until the maintainer confirms the real addresses.
5. `node scripts/check-docs.mjs` SHALL still report OK.

### Requirement 7: Safety

1. THE spec SHALL add no secret, token or new dependency, and SHALL change nothing under `packages/pathkit` or the app source folders.
