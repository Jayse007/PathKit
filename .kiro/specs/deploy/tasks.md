# Implementation Plan: Deploy

## Execution Rules

- Do one task at a time, in list order. Say which task is starting. Report the result in one or two sentences.
- Kiro runs no terminal command (a hook blocks them). The User runs commands from the repository root, one at a time: `node scripts/check-docs.mjs` and `node --test scripts/check-docs.test.mjs`.
- Do not edit anything under `packages/pathkit` or the app source folders. Add no dependency. Write no secret or token anywhere.
- Only the four actions named in the requirements are used. Commit messages are neutral.
- Do not say a task is done until the User has run the command and pasted the output.

## Tasks

- [x] 1. Write the workflow (under 1 hour)
  - Create `.github/workflows/deploy-pages.yml` as in the design: triggers, concurrency, `build` job, `deploy` job, one-line comment about tests.
  - _Requirements: 1, 2, 3, 4_

- [x] 2. Write the landing page (under 1 hour)
  - Create `deploy/index.html`: inline CSS, the five colours only, visible focus, 320 px wide, sentences from the root `README.md`.
  - _Requirements: 5_

- [x] 3. Update the documents (under 1 hour)
  - Add the "Build services" bullet list to `THIRD_PARTY.md` and keep "Last checked" current. Add the note to `docs/build-notes.md`. Leave the README placeholders alone.
  - Checkpoint: the User runs `node scripts/check-docs.mjs` (expect `docs-check: OK`) and `node --test scripts/check-docs.test.mjs` (expect all tests to pass).
  - _Requirements: 6, 7_

- [x] 4. User checkpoint: first run (under 1 hour)
  - The User sets Pages to the "GitHub Actions" source, pushes to `main` or starts the workflow by hand, opens the site root and both apps, and reports what failed.
  - After the User confirms the real addresses, a later task fills in the README placeholders.
  - _Requirements: 1 to 4_

- [ ] 5. Restyle the landing page (under 1 hour)
  - Replace `deploy/index.html` with the approved design (the text of the file is in the author's prompt). The author opens the file in a browser at 1440, 1280, 820 and 320 px width and reports.
  - _Requirements: 5_
