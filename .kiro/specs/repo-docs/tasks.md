# Implementation Plan: repo-docs

## Overview

Update the two root documents so they match the project as it is now. Documents only. No code, no tests, no commands.

## Execution Rules

These rules apply to every task below.

- Create and edit files only with the file tools. Change only `README.md` and `THIRD_PARTY.md` at the repository root. Create files only in `.kiro/specs/repo-docs/`.
- Run no command. The terminal is blocked by a project hook. Do not look for another way.
- Stop and ask before changing anything under `packages/`, `apps/`, `scripts/`, `.kiro/hooks`, `.kiro/steering`, any `package.json`, any `package-lock.json`, or `LICENSE`.
- Do not overwrite `.kiro/specs/repo-docs/.config.kiro` if it exists.
- Execute tasks one at a time, in list order, never in parallel.
- Say which task you are starting. When finished, report the result in one or two sentences, and list what was not checked.
- Write no test counts, task counts, live-demo links or invented URLs.
- Do not say a task is done until the user has approved it.

## Tasks

- [ ] 1. Write `README.md`
  - Read the current `README.md`, the first line of each `requirements.md` under `.kiro/specs`, the setup scripts, and each App_Readme
  - Replace the status text, update the run section, the layout section and "How it was built", and keep the other parts as the requirements say
  - Leave the old manual `npm install` block unchanged and ask the user about it in the report
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

- [ ] 2. Write `THIRD_PARTY.md`
  - Read the current `THIRD_PARTY.md` and open both App_Third_Party files to confirm the link targets exist
  - Set the date, rewrite the Library section, add the demo-apps section, update the fonts and images section, and keep the Methods and Tools and inspiration sections unchanged
  - Use the Reviewer_Facts as given
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [ ] 3. Checkpoint: user review
  - The user reads both files and approves them or lists changes
  - Report which statements were not checked, as listed in design.md
  - _Requirements: 1.3, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_
