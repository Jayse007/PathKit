# Design Document

## Overview

repo-docs edits two Markdown files. There is no code and no test. Kiro writes each file with the file tools, in one pass, from the current files plus what it reads from the repository. The user reads both files and approves them.

Design decisions:

- **Edit, do not rewrite.** The existing sections that the requirements say to keep (quick start, Node sentence, How it was built, Originality, Licence, Methods, Tools and inspiration) stay word for word. Only the parts named in the requirements change.
- **Read before writing.** For the layout section, Kiro reads the first line of each `requirements.md` under `.kiro/specs`. Kiro cannot list a folder with read_file, so it asks the user for the folder names, or reads the files named in the existing README and the tasks, and does not guess. A folder with no `requirements.md` is listed only if the user confirms what it is.
- **Links to the apps.** The links are relative: `apps/shot-rail/README.md`, `apps/skeleton-bench/README.md`, `apps/shot-rail/THIRD_PARTY.md`, `apps/skeleton-bench/THIRD_PARTY.md`. Kiro opens each target with read_file. If a target does not exist, Kiro stops and asks, because creating it would touch `apps/`.
- **App descriptions** use the wording in Requirement 2.2. Kiro may check them against each App_Readme and reports any difference instead of silently changing the wording.
- **No numbers that change.** No test counts, task counts or line counts appear. Package counts and versions appear only in Root_Third_Party, taken from the Reviewer_Facts.
- **Demo steps.** Each app gets the same three PowerShell steps, with `npm.cmd` as the project rules require, each on one line.
- **Old manual block.** The current README ends the run section with a block of `cd packages/pathkit`, `npm install`, `npm test`. The requirements do not mention it. Kiro leaves it unchanged and asks the user whether to replace `npm install` with `npm.cmd ci` and `npm test` with `npm.cmd test`.
- **Table.** The Root_Third_Party tables keep the existing columns (Name, Version range, Licence, Used for, Source). Version ranges come from the `package.json` files. If Kiro has not read them it writes the exact version only and leaves the range out.

## Not checked

Kiro runs no command, so the following are not verified by Kiro and are stated as such in its report:

- That `npm.cmd ci`, `npm.cmd test` and `npm.cmd run build` succeed in each app.
- That the package counts and licences in Requirement 3 match what `npm ci` installs today.
- That `setup.bat` and `setup.sh` install only the Library. Kiro reads the scripts and reports what they say.
- That links resolve when viewed on the hosting site. Kiro checks only that the target files exist.

## Error handling

- If a Protected_Path would have to change, stop and ask.
- If a fact needed for the layout section cannot be read, stop and ask.
- If the user pastes output that contradicts a Reviewer_Fact, report the difference and wait.
