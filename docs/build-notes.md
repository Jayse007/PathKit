# Build notes

Notes on work that spans the whole repository. The apps keep their own notes in `apps/shot-rail/docs/build-notes.md` and `apps/skeleton-bench/docs/build-notes.md`.

## Deploy to GitHub Pages

What was done:

- `.github/workflows/deploy-pages.yml` builds both apps with `npm ci` and `npm run build`, puts them in one folder (`_site/shot-rail`, `_site/skeleton-bench`, and `_site/index.html` from `deploy/index.html`) and publishes it with the GitHub Pages actions. It runs on a push to `main` and by hand.
- `deploy/index.html` is the landing page of the site root. It is a static page, not an app.
- `THIRD_PARTY.md` has a new "Build services" list naming the four actions. The four `LICENSE` files (MIT) were read on the actions' repositories.
- The spec is in `.kiro/specs/deploy/`.
- The Vite `base` settings of the apps (`/PathKit/shot-rail/` and `/PathKit/skeleton-bench/`) were already right for a project site at `/PathKit/`, so no app file changed.

What could not be checked:

- The workflow was never run, and the YAML was not validated by a tool. Whether the Pages source is set to "GitHub Actions" in the repository settings is not known.
- The built apps were not opened from the real addresses, so the asset paths under `/PathKit/` are unconfirmed.
- Node 24 on `ubuntu-latest` and the two-file `cache-dependency-path` were not tried.
- The landing page was restyled on 4 December 2026 (blueprint look). The contrast ratios in Requirement 5 were computed by the reviewer. The reviewer opened the page in a browser at 1440, 1280, 820 and 320 px width and saw no horizontal scrolling. The author checks the live page after the next push.
- The two live-demo placeholders in `README.md` are not filled in yet. The User confirms the real addresses first.
- The tests and the type check are not part of the workflow. They are run locally.
