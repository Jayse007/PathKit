# Design Document

## Overview

One workflow file, one static page, and two document edits. The site is a GitHub Pages project site at `https://<owner>.github.io/PathKit/`. Both Vite configs already set `base` to `/PathKit/shot-rail/` and `/PathKit/skeleton-bench/`, so the built apps expect to sit at those paths. Nothing in an app changes.

## Decisions

1. **Two jobs.** `build` has `contents: read`. `deploy` has `pages: write` and `id-token: write`, the least each step needs.
2. **No tests in the cloud.** The User runs the tests and the type check locally. A failing cloud test must not block the deploy. A one-line comment in the workflow says so.
3. **Only the apps' lock files.** `cache-dependency-path` lists the two app lock files. PathKit is imported from source by the apps, so it needs no install and no build.
4. **Folder `_site`.** Assembled with `cp -R` from each `dist`. `upload-pages-artifact@v3` packs it.
5. **Concurrency.** Group `pages`, `cancel-in-progress: false`, so a started deploy is never cut off.
6. **Landing page in `deploy/`.** It is a static page, not an app: no `package.json`, no build step. Blueprint look: grid paper background drawn with CSS gradients, one inline SVG drawing (a path, a camera, a car, three labels), two cards, no script.
7. **Licences.** The four actions are named in a bullet list in `THIRD_PARTY.md`, not in a table, because `scripts/check-docs.mjs` reads rows of five cells with a name in backticks first and an exact version second, and checks them against lock files. An action has no lock-file entry.
8. **README placeholders.** Left as they are until the User confirms the addresses.

## Files

| File | Purpose |
| --- | --- |
| `.github/workflows/deploy-pages.yml` | build both apps, assemble `_site`, publish |
| `deploy/index.html` | landing page of the site root |
| `THIRD_PARTY.md` | "Build services" list |
| `docs/build-notes.md` | what was done, what was not checked |

## Not checked by Kiro

The workflow cannot be run here and the YAML is not validated by a tool. The User checks it by pushing to `main` or starting it by hand, after setting Pages to the "GitHub Actions" source in the repository settings.
