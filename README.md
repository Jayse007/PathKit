# PathKit

This repository holds PathKit, a small motion library, and two demo apps that use it: Shot Rail and Skeleton Bench. It was built for the Kiroween 2026 hackathon, Skeleton Crew category. MIT licence.

## What is in this repository

- **PathKit** (`packages/pathkit`): a small TypeScript library with no runtime dependencies. Things with a position and a rotation (a camera, a vehicle, a prop) follow paths, orbit a point and aim at targets. PathKit bakes the motion into whole frames ahead of time, so you can read the position and rotation of a thing at any frame, and a motion check (`motionLinter`) reports moves that look rough. It also has the vector and quaternion maths, the curves and the constant-speed travel along a path that this needs.
- **Shot Rail** (`apps/shot-rail`): a browser tool for planning camera shots. A car drives along a road. You place cameras around it, play the shot on a timeline, and read a label for the angle and framing of each view. The main view can be saved as a PNG. It is rough planning, not a prediction of real footage. PathKit drives the car and the camera moves.
- **Skeleton Bench** (`apps/skeleton-bench`): a browser workbench with three simplified machines, a pump, a heat exchanger and a desk lamp. You orbit and zoom the view, explode a machine into its parts, click a part to read about it, and play a tour that visits each part. The specifications are invented sample data. PathKit drives the orbit, the explode motion and the tour.

## Live demo

- Shot Rail: https://jayse007.github.io/PathKit/shot-rail/
- Skeleton Bench: https://jayse007.github.io/PathKit/skeleton-bench/

A landing page with both apps is at https://jayse007.github.io/PathKit/ . The apps need a desktop browser.

New here? Read the [user guide](docs/user-guide.md).

## Run the demo apps

Each app has its own folder, its own `package.json` and its own `package-lock.json`. Run the commands from the app folder (`apps/shot-rail` or `apps/skeleton-bench`). In Windows PowerShell use `npm.cmd`, because PowerShell blocks `npm.ps1`. On macOS and Linux use `npm`.

```
npm.cmd ci
npm.cmd test
npm.cmd run dev
npm.cmd run build
```

- `npm.cmd ci` installs the exact versions in the lock file. Run it once on a fresh copy.
- `npm.cmd test` runs the app's tests once.
- `npm.cmd run dev` starts a local development server. Vite prints the address. Shot Rail is served under `/PathKit/shot-rail/` and Skeleton Bench under `/PathKit/skeleton-bench/`.
- `npm.cmd run build` makes a production build in the app's `dist` folder.

Shot Rail works best in a desktop window of 1280 x 640 or larger. It is made for desktop browsers.

Tested with Node.js 24.

## Run the PathKit checks

- Windows, in PowerShell: `.\setup.bat`
- macOS and Linux: `sh setup.sh`

The script installs the PathKit packages with `npm ci`, runs every check and prints PASS or FAIL for each step. It builds nothing.

If a step fails, run its command yourself to see the full output. The setup script shows only the last 30 lines of a failing step. The commands are `npm test` (inside `packages/pathkit`), `node --test scripts/check-constraints.test.mjs` and `node scripts/check-constraints.mjs --strict` (both from the repository root).

## Layout

- `packages/pathkit/src` the library
- `packages/pathkit/test` property-based and unit tests
- `apps/shot-rail` demo app 1, with its own README
- `apps/skeleton-bench` demo app 2, with its own README
- `scripts` the setup and check scripts
- `docs` guides for working on the library
  - `docs/user-guide.md` a three-minute guide to both demo apps
  - `docs/building-an-app-on-pathkit.md` how an app uses PathKit, and what PathKit cannot do
  - `docs/adding-a-constraint.md` how a new constraint was added
- `.kiro` the Kiro files: specs, steering and hooks
- `.kiro/docs/known-issues.md` problems found during development and how they were fixed
- `THIRD_PARTY.md` every outside library, method and tool, with its licence
- `LICENSE` the MIT licence

## Built with Kiro

The project was written in Kiro. The `.kiro` folder shows how:

- `.kiro/specs` has the requirements, the design and the task list of each part, written before the code and followed task by task.
- `.kiro/steering` has the rules Kiro follows when it works on this project.
- `.kiro/hooks` has the hooks that run on Kiro events.

Behaviour is checked with property-based tests and unit tests. Many of the tests were also checked by deliberately breaking the code to confirm they fail.

## Third-party software

One third-party package is inside the built apps: `three` (MIT). The build and test tools are not. `THIRD_PARTY.md` lists them all with their versions and licences.

## Originality

All code was written during the Kiroween 2026 submission period. There is no pre-existing code.

## Licence

MIT. See `LICENSE`.
