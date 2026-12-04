# Implementation Plan: Shot Rail

## Execution Rules

Read this section first. Then read only the current task.

- Do one task at a time, in list order. Say which task is starting. Report the result in one or two sentences.
- Kiro runs no terminal command (a hook blocks them). At each checkpoint, give the User one exact one-line command and the folder, then wait.
  - Allowed commands, each on one line, run from `apps/shot-rail`, one at a time: `npm.cmd install` (once, run by the User, the exact line given in task 2.2), `npm.cmd test` and `npm.cmd run build`.
  - The steering line for `apps/shot-rail` already exists in `.kiro/steering/windows-terminal.md`. There is no task for adding it. Kiro does not edit that file.
  - Never ask for npx, tsc, watch mode, a dev server or anything that does not exit.
  - The `dev` and `preview` scripts exist only for the User to run in their own terminal. Kiro never runs them and never asks for them.
- Imports: every relative import ends in `.js`, in `src` and in `test`. Never write `.ts` in an import path. Never change `module` or `moduleResolution`.
  - PathKit is imported only through one re-export file, `apps/shot-rail/src/logic/pathkit.ts`, which re-exports from `../../../../packages/pathkit/src/index.js` (four `../`: out of `logic/`, out of `src/`, out of `shot-rail/`, out of `apps/`). Everything else imports PathKit from that file. If a file ever sits at a different depth, the count changes by one `../` per level: count it again, do not copy it.
  - After editing a `.ts` file, check the editor diagnostics for it (say so if they are not visible).
  - Before marking a task done, open every `.ts` file touched, check that each relative import ends in `.js`, and list the files checked.
- Tests use Vitest with hand-written expected values, never values computed by the code under test.
  - No browser, no network, no random generators, no fast-check (it is not a dependency).
  - Exhaustive loops use plain comparisons that throw an Error naming the check, the index and the value. Call `expect` only for once-per-run checks.
  - Force the special cases. Keep each test file under 5 seconds.
  - Use `toThrow` with a SceneError instance for a SceneError. Never weaken a test to make it pass. Never freeze typed arrays; compare copies.
  - Each test task ends with "Source line it should catch": one concrete change to the source that must make a named test fail, so the User can break it once and confirm.
- If a check fails, say whether the code or the check is wrong. Make at most 3 fix attempts, then stop and report the failing inputs.
- Do not say a task is done until the User has run the command and pasted passing output. Report the passed, failed and skipped counts from the pasted output only. If output is missing or cut off, ask again. If a task is blocked, stop and ask.
- After every task, add one short entry to `apps/shot-rail/docs/build-notes.md`: what was done, what broke, what Kiro got wrong, which PathKit feature was used.
- Do not edit anything under `packages/pathkit`, any other `package.json`, `scripts/guard-*`, `.kiro/hooks/guard-*`, `scripts/check-constraints*` or `scripts/setup*`. Name no file or hook with the prefix `guard-`.
  - New files go only inside `apps/shot-rail/` (plus this spec). The only file that existed before this spec began and may change is `apps/shot-rail/README.md`; files this spec created may be changed (Requirements 1.6 and 1.7).
- Any "commonly said" note about an angle needs a source recorded in `docs/sources.md` (claim, source, date checked). Write nothing from memory. The User checks the text before it ships.
- Fonts: use the system font stack and no font files.
- Constants live in `src/logic/constants.ts`, with values exactly as in the design's Named constants table. Tests import them. A consistency test checks the derived constants.
- At the end of each task, state what was NOT tested (look, WebGL output, real browser, PNG download, feel of the controls, dev server).
- Spike rule: if S1 to S5 fails, stop and ask the User and invent no workaround. If S6 fails, use Outcome B without asking and record it in the build notes.
- A task marked "User checkpoint" needs the User's action or approval. Kiro does not do it.
- Tasks marked `*` (P3) are optional and blocked until the User says "go". Deploy is out of scope.

## Overview

The plan follows the approved design: the subject is baked for one lap at 240 fps, a pure Frame_Remap picks the baked frame for each displayed frame, and the cameras orbit or follow a rail with `aimAt` on the true subject position. The pure constants and two small pure pieces (the default Road points and `frame-remap.ts`) come first. The spikes S1 to S6 come next, with scenes built inline in `test/spike/` through `src/logic/pathkit.ts`, so they do not depend on later builders. The logic modules that depend on a spike (`target-converter`, `shot-builders`, `scene-set`) come after it. Stage and views follow, one item per task, each with its own User checkpoint. P2 features come after the P1 checkpoint. The design pass is about a third of the work. P3 is last and blocked.

Requirement and property numbers refer to `requirements.md` and to the Correctness Properties in `design.md`.

## Tasks

### Phase A: Setup

- [x] 1. Read-only checks before scaffolding
  - [x] 1.1 User checkpoint: confirm the steering line and the approved design
    - No file changes. The User confirms that `.kiro/steering/windows-terminal.md` already has the line for `apps/shot-rail` (`npm.cmd install`, `npm.cmd test`, `npm.cmd run build`, run from that folder), and that `requirements.md` and `design.md` are approved.
    - Kiro may read the steering file to check the line is there. Kiro does not edit it.
    - _Requirements: 1.5, 2.8, 23.1, 25.6_

- [x] 2. Scaffold the app
  - [x] 2.1 Create the app files
    - `package.json`: type module; exact versions with no `^` or `~`: runtime `three` 0.187.0; dev `@types/three` 0.187.0, `vite` 7.3.8, `vitest` 3.2.7, `typescript` 5.9.3; scripts `test` = `vitest run`, `build` = `vite build`, `dev` = `vite`, `preview` = `vite preview`.
    - Only the User runs `dev` and `preview`, in their own terminal. Kiro never runs them and never asks for them.
    - `tsconfig.json`: strict, NodeNext, noEmit, DOM lib, skipLibCheck, at least as strict as the PathKit tsconfig.
    - `vite.config.ts`: `base` `/PathKit/shot-rail/`; `server.fs.allow` includes the repository root.
    - `vitest.config.ts`: include `test/**/*.test.ts`, node environment.
    - `.gitignore` (node_modules, dist), a minimal `index.html` (system font stack, no font file).
    - `src/logic/pathkit.ts`: the single re-export from `../../../../packages/pathkit/src/index.js` (four `../`; count it again against the file's real depth).
    - `src/logic/constants.ts`: every constant of the design's Named constants table, with values exactly as in the design, and the derived ones computed from their sources (`BAKE_FPS`, `BAKED_LAP_FRAMES`, `LAP_SECONDS`, `SENSOR_HEIGHT_MM`, `FRAME_INTERVAL_MS`).
    - `THIRD_PARTY.md` (three 0.187.0 MIT, @types/three 0.187.0 MIT, Vite 7.3.8 MIT, Vitest 3.2.7 MIT, TypeScript 5.9.3 Apache-2.0), and stubs for `docs/build-notes.md` and `docs/sources.md`.
    - Risk to confirm at the first build: Vite resolves the import from outside the app root, and the tsconfig type-checks PathKit source without new errors.
    - _Requirements: 1.1, 1.2, 1.6, 1.8, 1.9, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.10_
  - [x] 2.2 User checkpoint: install
    - Kiro gives the one line `npm.cmd install` (run from `apps/shot-rail`; it installs the exact versions already pinned in `package.json`) and waits. No chained command. The User runs it and pastes the output. Kiro keeps `package-lock.json`.
    - _Requirements: 2.1, 2.8, 2.9_

- [x] 3. Constants consistency test
  - [x] 3.1 Write `test/logic/constants.test.ts`
    - `BAKE_FPS` = 240, `BAKED_LAP_FRAMES` = 1920, `LAP_SECONDS` = 8, `SENSOR_HEIGHT_MM` = 20.25, `FRAME_INTERVAL_MS` = 1000/30 (hand-written numbers).
    - Thresholds: -10 < 10 < 60 and 35 < 70. Ranges: `SHOT_LENGTH_MIN` < `SHOT_LENGTH_DEFAULT` < `SHOT_LENGTH_MAX`; `CAMERA_RADIUS_MIN` < `CAMERA_RADIUS_MAX`; `CAMERA_HEIGHT_MIN` < `CAMERA_HEIGHT_MAX`; `ROAD_POINTS_MIN` < `DEFAULT_ROAD_POINT_COUNT` < `ROAD_POINTS_MAX`. `CAMERA_IDS` has `MAX_CAMERAS` entries. Camera forward and up axes lie on different axes; car forward and up axes lie on different axes.
    - The User runs `npm.cmd test` (expected: this file passes; report the counts).
    - Source line it should catch: change `BAKE_OVERSAMPLE` from 8 to 4, or `SENSOR_WIDTH_MM` from 36 to 35.
    - _Requirements: 4.3, 5.5, 6.4, 8.8, 3.13, 23.2 (design Named constants)_

### Phase 0: Spike (stop and ask the User if S1 to S5 fails; record results in docs/build-notes.md)

- [x] 4. Default Road points
  - [x] 4.1 Add the default Road points
    - New file `src/logic/default-road.ts` (data only): 12 points, all with y = `SUBJECT_CENTRE_HEIGHT`, closed, about 120 m long, no bend tighter than about 8 m radius, no two consecutive points equal (including last to first). Hand-place the points on a smooth loop and write the coordinates in the file.
    - _Requirements: 3.11, 3.12 (design Property 13a)_
  - [x] 4.2 Write the default Road tests
    - Count is 12 (`DEFAULT_ROAD_POINT_COUNT`). Every y equals `SUBJECT_CENTRE_HEIGHT`. No two consecutive points are equal.
    - Length from `createCurve` and `createArcLengthTable` is printed and lies within 110 to 130 m.
    - Minimum bend radius from the points: for every three consecutive points (wrapping round), the radius of the circle through them is at least 8 m. The radius formula is written by hand in the test (side lengths a, b, c; area from the cross product; R = abc / 4 area).
    - Source line it should catch: move one point so two points sit 2 m apart at a sharp turn, or change one y value.
    - _Requirements: 3.11, 3.12 (design Property 13a)_

- [x] 5. Frame_Remap
  - [x] 5.1 Implement `src/logic/frame-remap.ts`
    - `remapDisplayedFrame(displayedFrame, lapFrames, bakedLapFrames, easeAmplitude)` as in the design: `u = (f mod lap) / lap` (remainder first), `s = u + A sin(2 pi u) / (2 pi)`, `b = min(round(s * baked), baked - 1)`. Pure. A value that is not a whole number of 0 or more throws an Error that names the value.
    - _Requirements: 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.17_
  - [x] 5.2 Write the Frame_Remap tests
    - Worked table (hand-written): f = 0, 1, 60, 120, 239, 240, 241, 599 give 0, 12, 633, 960, 1908, 0, 12, 956.
    - Sweep f = 0 to 599: called twice gives the same value; whole number; inside 0 to 1919; non-decreasing inside each 240-frame lap; at least two different step sizes occur. Throws naming the value for -1, 1.5, NaN, Infinity and -0.5.
    - Source line it should catch: remove the `min(..., baked - 1)` guard or take `(f / lap) mod 1` instead of the remainder first (the table fails at f = 240).
    - _Requirements: 3.5, 3.6, 3.7, 3.8, 3.9, 3.17, 23.16 (design Property 6)_

- [x] 6. Spike S1: constant spacing and the remap
  - [x] 6.1 Write the S1 test, part (a) and part (b), with the spacing measured and printed
    - File `test/spike/s1.test.ts`, scene built inline through `src/logic/pathkit.ts`: the default Road, one entity `subject` (forward +Z, up +Y) with `followPath` (speed = road length / `LAP_SECONDS`, `alignToPath` true), fps `BAKE_FPS`, frameCount `BAKED_LAP_FRAMES`. `validateScene` passes. The baked data is read back with `evaluateEntity`.
    - Part (a): the distance between consecutive baked positions over all 1920 frames is measured. The largest relative deviation from the mean is printed. For now the test asserts only that every step is above 0 (the tolerance comes in 6.3).
    - Part (b): for displayed frames 0 to 599 the remapped baked frame is whole and inside 0 to 1919. Over one lap (displayed frames 0 to 240), the largest distance between the baked positions picked for consecutive displayed frames divided by the smallest is above 2. Hand check: the ideal steps are about 12 baked frames near f = 0 and about 4 near f = 120, a ratio of 3; rounding moves each step by at most one baked frame, so the worst case is 11 / 5 = 2.2. With `EASE_AMPLITUDE` 0 every step is 8 baked frames and the ratio is about 1, so a plain "not all equal" check would not catch it.
    - Source line it should catch: set `EASE_AMPLITUDE` to 0 in `constants.ts` (part b then finds equal steps and fails).
    - _Requirements: 22.2, 22.3, 22.4, 3.18, 23.10 (design Property 6)_
  - [x] 6.2 User checkpoint: record the measured deviation
    - The User runs `npm.cmd test` and pastes the output with the printed deviation. Kiro records the value in the build notes and proposes a tolerance. The User agrees or changes it. If the deviation looks wrong, stop and ask.
    - _Requirements: 22.3, 22.12_
  - [x] 6.3 Add the agreed tolerance to the S1 test
    - Assert that every baked step is within the agreed tolerance of the mean step, and that the sum of all 1920 steps (including frame 1919 back to frame 0) equals the Road length within the agreed tolerance. Write the numbers in the test with a comment giving the measured values and the date.
    - The User runs `npm.cmd test` (expected: S1 passes).
    - Source line it should catch: change `LAP_SECONDS` in `constants.ts` from 8 to 4 (the speed doubles and the sum of the steps becomes twice the Road length).
    - _Requirements: 22.3 (design Property 6)_

- [x] 7. Spike S2: keyframed target and aimAt
  - [x] 7.1 Write the S2 test
    - File `test/spike/s2.test.ts`, scene inline: bake the subject as in S1. For displayed frames 0 to 59 build a keyframed target (frame, position) by hand from the baked position at the remapped frame. A camera entity (forward -Z, up +Y) with `aimAt` on that target at a fixed position (0, 5, 0), fps 30, frameCount 60. `validateScene` passes; bake succeeds.
    - For every frame, the camera's forward vector (the -Z axis rotated by the baked quaternion, using `rotateVec`) matches the unit direction from the camera to the target position within 1e-9 (compare vectors, not raw quaternion components).
    - Target has exactly 60 keyframes with frames 0 to 59 in order.
    - Source line it should catch: use the baked position at displayed frame f instead of the remapped baked frame when building the keyframes.
    - _Requirements: 22.5, 8.11 (design Property 9)_

- [x] 8. Spike S3: orbitAround with speed 0 and a keyframed target
  - [x] 8.1 Write the S3 test
    - File `test/spike/s3.test.ts`, scene inline: a keyframed target moving along a straight line, and a camera with `orbitAround` (axis +Y, radius 8, speed 0, `startAngle` 30) on that target.
    - For every frame, camera minus target equals (8 sin 30 deg, 0, 8 cos 30 deg) = (4, 0, 6.9282032) within 1e-9 (hand-written numbers), and the camera position changes as the target moves.
    - Source line it should catch: set `speed` to 10 in the scene (the offset then changes with the frame).
    - _Requirements: 22.6, 7.6 (design Property 11)_

- [x] 9. Spike S4: two targets, height and aim
  - [x] 9.1 Write the S4 test
    - File `test/spike/s4.test.ts`, scene inline: a `subject` keyframed target on a straight line, and a `centre` target equal to it shifted by (0, h, 0). One camera: `orbitAround` order 0 on `centre` (radius r, axis +Y, speed 0), then `aimAt` order 1 on `subject`. Cases (h, r): (1.5, 8), (-0.3, 12), (0, 5), (40, 60), (-0.5, 3).
    - For every case and frame: camera y = subject y + h within 1e-9; horizontal distance to the subject = r within 1e-9; elevation atan2(h, r) in degrees matches hand-written values (10.6197, -1.4321, 0, 33.6901, -9.4623 degrees, each within 1e-3); the camera's forward vector points at the true subject position within 1e-9.
    - Include one wrong-target scene (aimAt on `centre`): for h = 1.5 its forward vector is level (y component 0) and the test checks that it differs from the correct one, so the check has teeth.
    - Source line it should catch: point `aimAt` at `centre` instead of `subject`, or `orbitAround` at `subject` instead of `centre`.
    - _Requirements: 22.7, 5.9, 7.7, 8.14 (design Property 11)_

- [x] 10. Spike S5: bake time for the subject plus six cameras
  - [x] 10.1 Write the S5 test
    - File `test/spike/s5.test.ts`, scene inline: the subject bake (1920 frames at 240 fps) and one camera scene with six orbiting cameras (`cam-1` to `cam-6`) at 240 frames, each with `orbitAround` then `aimAt`. Measure with a clock around the two `bake` calls. Print the time and `S5_TARGET_MS`. Assert that the bakes succeed and that the baked camera scene has exactly six entities with the ids `cam-1` to `cam-6` in that order. Never assert the time.
    - Source line it should catch: bake only five cameras (the test that counts six entities in the baked scene fails).
    - _Requirements: 22.8, 7.1 (design Property 12)_
  - [x] 10.2 User checkpoint: report the bake time
    - The User runs `npm.cmd test` and pastes the output with the printed time. Kiro records it in the build notes and says whether it is under 100 ms. No failure on timing.
    - _Requirements: 22.8_

- [x] 11. Spike S6: one scene or two
  - [x] 11.1 Write the S6 test
    - File `test/spike/s6.test.ts`, scene inline: a combined scene with one rail camera (`followPath` order 0, `alignToPath` false, then `aimAt` order 1) plus three orbiting cameras, with a two-point open rail path. The same cameras baked alone (rail camera alone with the rail; the three orbit cameras together with `PLACEHOLDER_PATH`).
    - For every camera and every frame, all 7 baked values (3 position, 4 rotation) in the combined bake equal the separate bake within 1e-9. Counts per camera are printed.
    - The test prints "S6 Outcome A" when all match. On a mismatch it fails with the camera, frame and component, and Kiro uses Outcome B (no question to the User).
    - Source line it should catch: give two cameras the same target name with different keyframes in the combined scene (the comparison fails).
    - _Requirements: 22.9, 22.10 (design Property 12)_
  - [x] 11.2 User checkpoint: record the S6 outcome
    - The User runs `npm.cmd test` and pastes the output. Kiro writes Outcome A or Outcome B, with the measured result, in the build notes. The recorded outcome is hard-coded in Task 22. If the test fails, Outcome B applies without asking.
    - _Requirements: 22.10, 22.11, 8.13_

- [x] 12. Lap seam check (KI-11 regression)
  - [x] 12.1 Write the seam test
    - File `test/spike/lap-seam.test.ts`, scene inline.
    - (a) Default Road, one-lap bake as in S1: the angle between the rotation at baked frame 1919 and baked frame 0 (`quatAngle` of `quatInverse(a)` times `b`) is at most 2 degrees.
    - (b) A twisted closed 3D loop (a 3D figure-eight with points of different y, hand-written, at least 8 points), baked directly with `bake` and bypassing Road validation (test only): the same angle is above 40 degrees.
    - Source line it should catch: give one default Road point a different y (part a fails); or make the figure-eight flat (part b fails).
    - _Requirements: 3.11, 3.4 (design Property 13)_

- [x] 13. Checkpoint: Phase 0 spike
  - Ensure all tests pass, ask the user if questions arise. The User runs `npm.cmd test` and pastes the output. Kiro reports the counts and the recorded results (S1 deviation, S5 time, S6 outcome).

### Phase 1: Pure logic (pure, tested)

- [x] 14. Lens_Module
  - [x] 14.1 Implement `src/logic/lens.ts`
    - `fieldOfViewForFocalLengthMm`: horizontal 2 atan(18 / f), vertical 2 atan(10.125 / f), work in radians, convert to degrees at the output. A value that is 0 or less, or not finite, throws an Error that names the value.
    - _Requirements: 4.1, 4.2, 4.4, 4.6, 4.7, 4.8, 4.9_
  - [x] 14.2 Write the lens tests
    - Table to 1 decimal place (hand-written): 24 mm 73.7 / 45.7, 35 mm 54.4 / 32.3, 50 mm 39.6 / 22.9, 85 mm 23.9 / 13.6. The unrounded 24 mm vertical value is 45.747 (within 0.001) and is not 45.75.
    - Throws naming the value for 0, -1, -0.001, NaN, Infinity. Same input gives the same output.
    - Source line it should catch: use 20 instead of 20.25 for the sensor height in the vertical formula (24 mm vertical becomes 45.2 and fails).
    - _Requirements: 4.1, 4.2, 4.3, 4.6, 4.7, 23.4, 23.5 (design Property 1, 2)_

- [x] 15. Label_Module
  - [x] 15.1 Implement `src/logic/labels.ts`
    - `angleLabel` and `framingLabel` using the named thresholds from `constants.ts`. Overhead takes precedence over high angle. `framingLabel` throws naming the value when the input is not finite or outside 0 to 100.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 6.1, 6.2, 6.3, 6.4, 6.8_
  - [x] 15.2 Write the label tests
    - Elevation table: -10.1, -10, -9.9, 9.9, 10, 10.1, 59.9, 60, 60.1 give low angle, eye level, eye level, eye level, eye level, high angle, high angle, high angle, overhead.
    - Fill table: 34.9, 35, 35.1, 69.9, 70, 70.1 give wide, medium, medium, medium, medium, close-up. Fill of -0.1, 100.1, NaN, Infinity throws naming the value; 0 and 100 are accepted.
    - Source line it should catch: change `<= 10` to `< 10` for the eye-level upper bound.
    - _Requirements: 5.1 to 5.4, 6.1 to 6.3, 6.8, 23.6 (design Property 3)_

- [x] 16. Fill_Fraction
  - [x] 16.1 Implement `src/logic/fill.ts`
    - `subjectBoxCorners`, `projectToNdc`, `fillFractionPercent` and `framingPercent` as in the design. All write into caller-supplied buffers and allocate nothing per call. A non-finite coordinate or a count below 1 throws an Error that names the index and value. A point behind the camera makes `projectToNdc` return false and `framingPercent` return 100.
    - _Requirements: 6.6, 6.7, 6.8, 11.11_
  - [x] 16.2 Write the Fill_Fraction tests
    - Three NDC cases: height decides (x -0.2 to 0.2, y -0.5 to 0.5) gives 50 (medium); width decides (x -0.9 to 0.9, y -0.1 to 0.1) gives 90 (close-up); partly outside (x -1.5 to 0.5, y -0.2 to 0.2) gives 75.
    - Realistic pose: camera at (0, 0, 10), identity rotation, 50 mm lens, aspect 16/9, box at the origin with half-extents (0.9, 0.7, 2.2): all 8 corners match the design table to 5 decimals (for example (-0.320513, -0.443178) for corner 1 and (-0.204918, -0.283344) for corner 5), and the result is 44.3 to 1 decimal place, medium.
    - Behind the camera: a corner at z = 12 gives false and `framingPercent` returns 100. Throws for NaN and for count 0.
    - Source line it should catch: use `min(w, h)` instead of `max(w, h)` (the height-decides case fails), or drop the behind-camera short-circuit.
    - _Requirements: 6.6, 6.7, 6.8, 23.19 (design Property 4)_

- [x] 17. Frame_Mapper
  - [x] 17.1 Implement `src/logic/frame-mapper.ts`
    - `scrubToFrame` (clamp first, then round, return no -0), `frameToSeconds`, `secondsToFrame`. A scrub value that is not finite throws an Error that names the value.
    - _Requirements: 11.2, 11.3, 11.4, 11.5, 11.6_
  - [x] 17.2 Write the Frame_Mapper tests
    - Scrub table with lastFrame 239: -5, -0.4, -0, 0, 0.4, 238.5, 239, 239.5, 244 give 0, 0, 0, 0, 0, 239, 239, 239, 239 (hand-checked: 238.5 rounds to 239). Every result is whole and `Object.is(result, -0)` is false. NaN, Infinity, -Infinity throw naming the value.
    - Every whole frame 0 to 600: `secondsToFrame(frameToSeconds(f, 30), 30)` equals f.
    - Source line it should catch: round before clamping, or return `Math.round(x)` without adding 0 (the -0 check fails).
    - _Requirements: 11.3, 11.4, 11.5, 11.6, 23.7 (design Property 5)_

- [x] 18. Road validation
  - [x] 18.1 Implement `src/logic/road-validation.ts`
    - `validateRoad(points)` returns the road or a message. Refuses fewer than 3 or more than 100 points with a message that names the count and the range 3 to 100; refuses points whose y differ; refuses coincident consecutive points (including last to first). Wraps nothing from `createCurve` that it can check first.
    - _Requirements: 3.11, 3.13_
  - [x] 18.2 Write the Road validation tests
    - Flat, non-coincident closed candidates with 2, 3, 100, 101 points: 2 and 101 refused with the count and "3" and "100" in the message; 3 and 100 accepted. A flat road with one duplicated consecutive point is refused. A road with one point at a different y is refused.
    - Source line it should catch: change `> 100` to `>= 100` in the maximum check (the 100-point case fails).
    - _Requirements: 3.11, 3.13, 23.17 (design Property 7)_

- [x] 19. Shot_Length validation
  - [x] 19.1 Implement `src/logic/shot-length.ts`
    - `validateShotLength(value)`: whole number from 60 to 600, otherwise a message that states the range 60 to 600.
    - _Requirements: 8.8, 8.9_
  - [x] 19.2 Write the Shot_Length tests
    - 59 and 601 refused with the range in the message; 60, 240, 600 accepted. 240.5, NaN and Infinity refused.
    - Source line it should catch: change `SHOT_LENGTH_MAX` use to `<` instead of `<=` (600 fails).
    - _Requirements: 8.8, 8.9, 23.18 (design Property 8)_

- [x] 20. Target_Converter (after S2)
  - [x] 20.1 Implement `src/logic/target-converter.ts`
    - `buildKeyframedTarget` as in the design: exactly one keyframe per displayed frame, each equal to the baked position at the baked frame the remap picks, shifted by (0, heightOffsetM, 0). Pure; allocation is allowed here (setup code).
    - _Requirements: 8.11, 8.14, 3.4_
  - [x] 20.2 Write the Target_Converter tests
    - Small baked fixture (a straight-line subject, hand-written positions) and a hand-written remap table. For every displayed frame: exactly one keyframe at that frame index; its position equals the baked position at the table's baked frame; with a height offset of 1.5 the y is exactly 1.5 higher and x and z are equal. Offsets 0, 1.5, -0.3, 40.
    - Source line it should catch: read the baked frame f instead of remap(f), or forget the height shift.
    - _Requirements: 8.11, 8.14, 23.9 (design Property 9)_

- [x] 21. Shot_Builders (after S3 and S4)
  - [x] 21.1 Implement `src/logic/shot-builders.ts`
    - `buildCameraScene` for tracking, orbit, push-in and crane as in the design's table. Constraint order: `orbitAround` (or `followPath`) at order 0, `aimAt` at order 1. Orbit speed = `ORBIT_SWEEP_DEG` / (shot length / `FRAME_RATE`). Rails: push-in end at `PUSH_IN_END_RATIO` of the start offset; crane rises `CRANE_RISE_M`. Rail speed = rail length times `FRAME_RATE` / shot length, so `path-end-reached` never fires on a visible frame. Camera axes come from `constants.ts`.
    - _Requirements: 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.14, 7.6, 7.7_
  - [x] 21.2 Write the Shot_Builder tests
    - For each of the 4 types: `validateScene` does not throw; exact entity id and exact constraint list in order (`orbitAround`, `aimAt` or `followPath`, `aimAt`), orders strictly increasing; camera forward -Z and up +Y.
    - Rail speed: for push-in and crane at lengths 60, 240, 600, the baked rail travelled distance at the last frame is below the rail length (hand-written: length times (N-1)/N), and `motionLinter` returns no `path-end-reached` finding.
    - Orbit: the angle at the last frame minus the start is 180 degrees times (N-1)/N within 1e-9.
    - Source line it should catch: swap the `order` values of `orbitAround` and `aimAt`, or use `railLength * FRAME_RATE / (N - 1)` for the speed (the no-finding check fails).
    - _Requirements: 8.2 to 8.7, 8.14, 23.8 (design Property 10, 11)_

- [x] 22. Scene_Set (after S6; the recorded outcome is hard-coded)
  - [x] 22.1 Implement `src/logic/scene-set.ts`
    - `buildSceneSet` with the S6 outcome recorded in Task 11.2 written in as a constant (not tested at runtime). Outcome A: one scene with every camera. Outcome B: scene 1 with the Main_Camera alone, scene 2 with the others. Write the outcome and the reason in a comment.
    - _Requirements: 8.10, 8.13, 22.10_
  - [x] 22.2 Write the Scene_Set tests (the S6 regression)
    - Three cameras plus one rail camera: the set has 1 scene (Outcome A) or 2 scenes (Outcome B) as recorded; every camera id appears exactly once; the Main_Camera is in scene 1 for Outcome B; every scene passes `validateScene`.
    - For every camera and frame, all 7 baked values from the set equal a separate solo bake within 1e-9.
    - Source line it should catch: add a camera to both scenes, or drop `cam-3` from the set.
    - _Requirements: 8.10, 8.13, 22.9, 22.10 (design Property 12)_

- [x] 23. Finding words
  - [x] 23.1 Implement `src/logic/findings.ts`
    - Plain-words table from the design for the five codes (`path-end-reached`, `rotation-conflict`, `aim-vertical`, `speed-spike`, `roll-change`): severity text, wording, one-line explanation. An unknown code falls back to the finding's own message. An empty list gives a message that says no problems were found and that the check is rough.
    - _Requirements: 9.2, 9.5, 9.6, 9.7_
  - [x] 23.2 Write the findings tests
    - The five codes give exactly the design wording and a severity text label ("Note" or "Warning"); an unknown code gives its own message; an empty list gives the no-problems text containing "rough".
    - Source line it should catch: swap the wording of `speed-spike` and `roll-change`.
    - _Requirements: 9.2, 9.5, 9.7 (design Plain-words findings table)_

- [x] 24. Contrast function
  - [x] 24.1 Implement `src/logic/contrast.ts`
    - `contrastRatio(fg, bg)` with the WCAG relative-luminance formula. Palette pairs come in Task 47.
    - _Requirements: 19.2_
  - [x] 24.2 Write the contrast function tests
    - Hand-written: black on white gives 21 (within 1e-9); white on white gives 1; #777777 on white gives about 4.48 (within 0.01, so below 4.5); #767676 on white gives about 4.54 (above 4.5). The order of the two colours does not change the result.
    - Source line it should catch: use 0.04045 as 0.4045 in the linearisation threshold, or drop the +0.05 terms.
    - _Requirements: 19.2 (design Property 14, function part)_

- [x] 25. Storage wrapper
  - [x] 25.1 Implement `src/logic/storage.ts`
    - `readSetting` and `writeSetting`, every access inside try/catch, keys prefixed with `STORAGE_KEY_PREFIX` (`shot-rail:`). Takes the storage object as a parameter with the browser one as default, so tests pass a mock.
    - _Requirements: 20.1, 20.2, 20.3_
  - [x] 25.2 Write the storage tests
    - Four failure modes with a mock: `getItem` throws; `setItem` throws; the storage object is missing; the stored text is not valid JSON. `readSetting` returns the fallback in each; `writeSetting` does not throw. A working mock round trip stores under `shot-rail:` plus the key.
    - Source line it should catch: remove the try/catch around `setItem`.
    - _Requirements: 20.1, 20.2, 20.3 (design Property 15)_

- [x] 26. Integration: the three sample shots
  - [x] 26.1 Write `test/logic/samples-integration.test.ts`
    - Define the three samples in `src/logic/samples.ts` first (values from the design's Samples table: orbit around the car; push-in from a low camera; crane up), each a `RigSettings`-shaped value with shot length 240. Each goes through the subject bake, `buildKeyframedTarget`, `buildSceneSet`, `bake`, `motionLinter`, and every scene passes `validateScene`.
    - Each sample's main camera evaluates at frames 0, 120 and 239 without throwing; the linter returns an array; a count of findings is printed.
    - Each sample's values lie inside the allowed ranges from `constants.ts`: horizontal distance 3 to 60 m, height -0.5 to 40 m, lens in `LENS_PRESETS_MM`, shot length 60 to 600 (checked with plain comparisons naming the sample and the field).
    - Source line it should catch: set one sample's `horizontalDistanceM` to 0 (the build throws or the radius check fails), or set a shot length of 59.
    - _Requirements: 10.2, 10.5, 8.6, 9.1 (design Testing Strategy, integration)_

- [x] 27. Checkpoint: Phase 1
  - Ensure all tests pass, ask the user if questions arise. The User runs `npm.cmd test` and pastes the output. Kiro reports the counts.

### Phase 2: Stage and views (each item is its own task with its own User checkpoint)

- [x] 28. CameraRig
  - [x] 28.1 Implement `src/view/camera-rig.ts`
    - Bake scheduling: a dirty flag; at most one re-bake per animation frame (changes in the same frame coalesce); the subject bake is cached and redone only when the subject kind or the Road changes. A re-bake never starts playback. Builds the Scene_Set, bakes each scene, runs `motionLinter` and keeps only the findings for the main camera. Errors from `bake`, `validateScene` or `motionLinter` are caught and returned as the plain messages in the design's Error Handling table.
    - `evaluate(cameraId, displayedFrame, out)` calls `evaluateEntity` only and writes into the caller's buffer. No object, array or closure is created per call.
    - The scheduler logic is a small pure function or class with no DOM, so it can be tested in Node.
    - _Requirements: 8.10, 8.12, 8.15, 9.1, 9.8, 11.10, 11.11, 11.14_
  - [x] 28.2 Write the CameraRig tests
    - Five `markDirty` calls in one animation frame give one bake. A camera-only change does not rebake the subject; a Road change does. After a bake the reported play state is paused and the frame is unchanged. `evaluate` returns the same buffer object it was given, for 1000 calls. A thrown error inside the bake comes back as a message that names what failed and what to do next. `motionLinter` findings for other cameras are dropped.
    - Source line it should catch: bake inside `markDirty` instead of at the frame tick, or create a new output object inside `evaluate`.
    - _Requirements: 8.12, 8.15, 9.1, 9.8, 11.10, 11.11, 11.14 (design Re-bake scheduling)_

- [x] 29. Main renderer and camera
  - [x] 29.1 Implement `src/view/main-view.ts` and wire `index.html`
    - One main `THREE.WebGLRenderer` (pixel ratio capped at `DEVICE_PIXEL_RATIO_CAP`), a `PerspectiveCamera` with aspect 16/9 set before `setFocalLength`, `filmGauge` 36, position and rotation from `evaluateEntity` through `position.set` and `quaternion.set` (no per-frame allocation). Renders on change, not on a free-running loop. A WebGL failure shows a message that says what failed and what the User can do next. The view is empty (a grid at the ground only).
    - _Requirements: 4.5, 11.11, 17.1, 18.6, 20.4_
  - [x] 29.2 User checkpoint: view the empty stage
    - The User opens the app in a browser in their own way (their own terminal, their own choice) and checks: the 16:9 frame, the ground grid, that a changed lens changes the field of view. Kiro states what was not tested.
    - _Requirements: 25.1, 25.2_
  - [x] 29.3 User checkpoint: approve the safe-area size and its source
    - The design names no safe-area size. Kiro searches for a reputable published value (for example a broadcast standard's action-safe or title-safe area), records claim, source and date checked in `docs/sources.md`, and proposes one fraction of the frame. The User approves it before it is written into `constants.ts` as `SAFE_AREA_FRACTION`. Write nothing from memory.
    - _Requirements: 17.8, 24.4_
  - [x] 29.4 Implement the guides
    - Pure `src/logic/guides.ts`: `thirdsLines(width, height)` gives the two vertical lines at 1/3 and 2/3 of the width and the two horizontal lines at 1/3 and 2/3 of the height; `safeAreaRect(width, height, fraction)` gives a centred rectangle of that fraction of each side. A 2D overlay canvas on the main view draws them. Toggles with visible labels, tooltips and the keys T and G; their on or off state is stored as `thirdsGuideOn` and `safeAreaGuideOn` through `storage.ts`.
    - _Requirements: 17.7, 17.8, 18.1, 18.2, 20.1_
  - [x] 29.5 Write the guides tests
    - Hand-written: for 1600 x 900, `thirdsLines` gives x = 533.333 and 1066.667 and y = 300 and 600 (within 1e-3); `safeAreaRect(1600, 900, 0.9)` gives x 80, y 45, width 1440, height 810. Toggling stores the matching key with a mock storage; a storage that throws still toggles the guide.
    - Source line it should catch: use 1/4 instead of 1/3 for the thirds, or forget to centre the safe-area rectangle.
    - _Requirements: 17.7, 17.8, 20.2, 20.3_
  - [x] 29.6 User checkpoint: view the guides
    - The User toggles both guides in a browser in their own way, with the mouse and with T and G. Kiro states what was not tested.
    - _Requirements: 17.7, 17.8, 25.1, 25.2_

- [x] 30. Subject and road drawing
  - [x] 30.1 Implement the car and the road in `src/view/subject-view.ts`
    - Car from boxes and cylinders only (the requirement now reads "simple shapes made in code", and task 36.4.9 replaces this car with the Spark car), no brand, logo or licence plate text (now part of 3.1; 3.2 is merged into it), drawn offset down by `SUBJECT_CENTRE_HEIGHT` so the entity origin is the box centre. Road mesh at ground level from `ROAD_DRAW_SAMPLES` samples along the curve. The car pose comes from the baked subject at the remapped baked frame.
    - _Requirements: 3.1 (3.2 is merged into 3.1), 3.3, 3.4, 3.12_
  - [x] 30.2 User checkpoint: view the car on the road
    - The User views the car and the road in a browser in their own way and scrubs through frames (without a dev-server request from Kiro). Check the car sits on the road, faces its direction of travel, and speeds up and slows down along a lap. Kiro states what was not tested.
    - _Requirements: 3.4, 3.9, 25.1, 25.2_

- [x] 31. Stage_Overview
  - [x] 31.1 Implement `src/view/stage-overview.ts`
    - A small top-down view using the shared auxiliary renderer, drawing the car, the road, the camera positions and the camera rails (push-in and crane). After its render the image is copied into its own 2D canvas with `drawImage` before the shared renderer is reused.
    - _Requirements: 17.2_
  - [x] 31.2 User checkpoint: view the Stage_Overview
    - The User views the overview in a browser in their own way. Check the cameras and rails show in the right places. Kiro states what was not tested.
    - _Requirements: 17.2, 25.1, 25.2_

- [x] 32. Coverage_Grid
  - [x] 32.1 Implement the grid rules in `src/view/coverage-grid-rules.ts` (pure)
    - `shouldRenderGrid(mode, changed, playing, msSinceLast)`: false outside Angle mode; true on change; while playing, true at `PLAYBACK_RATE_GRID` (every 100 ms); false when nothing changed and the Timeline is stopped. `addCamera(count)`: refuses a seventh camera with a message that states the limit of 6. `selectMain(id)`: returns the clicked camera as the Main_Camera.
    - _Requirements: 7.1, 7.5, 7.8, 7.9, 7.10, 7.11_
  - [x] 32.2 Write the grid rules tests
    - Table over mode (Angle, Move) x changed x playing x time (0, 99, 100, 250 ms): the render decision matches a hand-written table. Adding cameras 1 to 6 works; the seventh is refused with "6" in the message and the camera list unchanged. Click on tile 3 selects `cam-3`.
    - Source line it should catch: remove the Angle-mode check, or change the grid refresh interval to 1000 / 30.
    - _Requirements: 7.1, 7.5, 7.8, 7.9, 7.10, 7.11 (design Rendering layer)_
  - [x] 32.3 Implement the grid view in `src/view/coverage-grid.ts`
    - The shared auxiliary renderer draws each tile and copies it into a per-tile 2D canvas, with the Angle_Label and Framing_Label on each tile (text, from `labels.ts` and `fill.ts`). Click or Enter on a tile makes it the Main_Camera. Renders only in Angle mode.
    - _Requirements: 7.1, 7.4, 7.5, 7.8, 7.9, 7.10_
  - [x] 32.3a Main_Camera swap rule
    - Pure function `planMainChange(cameras, newMainId)` in `src/view/coverage-grid-rules.ts`, hand-written tests in the existing `test/view/coverage-grid-rules.test.ts`, then wire it into `onSelect` in `src/main.ts` in place of the refusal.
    - Source line it should catch: convert the new Main_Camera as well, or leave crane out of the check.
    - _Requirements: 7.5_
  - [x] 32.4 User checkpoint: view the Coverage_Grid
    - The User views the grid in a browser in their own way: up to six tiles, labels on each tile, click to make main, seventh camera refused, click tile 2: cam-2 becomes main, cam-1 becomes an orbit shot, and the status line says so. Kiro states what was not tested.
    - _Requirements: 7.1, 7.4, 7.5, 7.11, 25.1, 25.2_

### Phase 3: Modes, timeline and motion check

- [x] 33. Playback stepping (pure)
  - [x] 33.1 Implement `src/logic/playback.ts`
    - A pure state: `{ playing, frame, accumulatorMs }` and `stepPlayback(state, elapsedMs, lastFrame)` that advances whole frames with an accumulator, caps at `PLAYBACK_MAX_CATCHUP_FRAMES` (drops the backlog), stops at the last frame. The state starts paused at frame 0. Only an explicit `play` action sets `playing`.
    - _Requirements: 11.8, 11.9, 11.13, 11.14_
  - [x] 33.2 Write the playback tests
    - Elapsed 33.34 ms advances 1 frame; 100 ms advances 3; 10 000 ms advances at most 5 and the backlog is dropped; the last frame stops playing; a paused state never moves. Frames are always whole.
    - Table of events that must not start playback: start, load a sample, change mode, change Shot_Type, change Subject, change Shot_Length, re-bake, scrub, keyboard step. Each leaves `playing` false. Only `play` sets it true.
    - Source line it should catch: remove the catch-up cap, or set `playing: true` in the load-sample action.
    - _Requirements: 11.8, 11.9, 11.13, 11.14, 8.15, 10.6 (design Rendering layer)_

- [x] 34. Timeline UI
  - [x] 34.1 Implement `src/view/timeline.ts`
    - Play, pause, scrub, frame counter, finding marks at the frames of the findings (Requirement 11.7 now also lists step back, step forward, a ruler, a playhead pill and a hover guide; task 36.4.5 builds them). Play and pause use the pure state from Task 33. The scrub uses `scrubToFrame`. Labels and tooltips on every control. Starts paused at frame 0. Stops at the last frame. While playing it evaluates only and never bakes.
    - _Requirements: 11.7, 11.8, 11.9, 11.10, 11.12 (reworded: step back, play or pause and step forward follow 18.1 and 18.2), 11.13, 17.16, 18.1_
  - [x] 34.2 User checkpoint: try the Timeline
    - The User tries play, pause, scrub and the frame counter in a browser in their own way. Check the app opens paused at frame 0 and never starts by itself. Also check: scrub to a frame, then turn the wheel over the main view: the picture zooms and the lens menu shows Custom; the page does not scroll. Kiro states what was not tested.
    - _Requirements: 11.7, 11.13, 11.14, 17.16, 25.1, 25.2_
  - [x] 34.3 Lens zoom rule (pure), tests and wheel wiring
    - Pure functions in `src/logic/lens-zoom.ts` with hand-written tests in `test/logic/lens-zoom.test.ts`; a `lensZoom` line in `term-text.ts`; then one function in `src/main.ts` that sets the main camera's lens everywhere (the picture, the camera's saved lens, its Coverage_Grid tile, the lens menu), used by the lens menu and by the wheel over the main view. The slider and the + and - keys come with tasks 37.1 and 37.2. Source line it should catch: swap the zoom direction, or remove the 24 to 85 clamp.
    - _Requirements: 4.10, 4.11, 4.12_

- [x] 35. Keyboard map (pure first)
  - [x] 35.1 Implement `src/logic/key-map.ts`
    - Pure `actionForKey(key, focusInTextField)` from the design's Keyboard map: Space, Left, Right, Home, End, A, M, 1 to 6, L, + (and =), -, S, T, G, C, ?. No action while focus is in a text or number field. Each action has exactly one primary key (= is an alias of +).
    - _Requirements: 11.12, 18.1, 18.2_
  - [x] 35.2 Write the key map tests
    - Every key in the table gives its action (hand-written). Unknown keys give none. Every action appears for exactly one primary key (= is an alias of +). Typing "a" or "1" in a number field gives no action.
    - Source line it should catch: map `M` to the same action as `A`, or drop the text-field check.
    - _Requirements: 11.12, 18.1, 18.2 (design Keyboard map; 36.4.5a compares the icon-only button names with these keys)_

- [x] 36. Interface layout
  - [x] 36.1 Implement the layout in `index.html` and `src/view/layout.ts`
    - Regions only: the main camera view (16:9, the largest region), the Stage_Overview, the controls column on the left, the readout column on the right, the Timeline directly below the main camera view. Empty regions show a message that says what the User can do next. Plain labels. One-line explanations on hover and on keyboard focus for terms that need them.
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.9, 17.10, 18.5_
  - [x] 36.2 User checkpoint: view the layout
    - The User views the layout in a browser in their own way and reports problems. Kiro states what was not tested.
    - _Requirements: 17.1 to 17.5, 25.1, 25.2_
  - [x] 36.3 Revisit the layout when every region exists
    - Plan with the User how everything fits one screen in a full-screen PC window. PC only; phones are not a target.
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_
  - [ ] 36.4 Build the agreed layout and style changes
    - The nine change groups of `design.md` "Restyle" R11 (`restyle-brief.md` section 8), built one group at a time in order 1 to 9. Read only the R-section of the group you are on (R1 to R10) and its row in R11. The sub-tasks below are numbered 36.4.1 to 36.4.9; a group that is too large for one session is split into lettered parts (for example 36.4.5a, 36.4.5b), and every part ends in its own User checkpoint.
    - Rules for every sub-task of 36.4:
      - Say which sub-task is starting. Change only the files it names (from design.md R11). Never change anything under `src/logic/` (not even `constants.ts`), never add a dependency, a font file, or an image or icon from outside the repository. Icons are inline SVG drawn in code (`src/view/icons.ts`). Keep the system font stack.
      - Pure rules first: write each new pure rule's hand-written test before the code that uses it (tests with the expected values from design.md, never values read from the code under test). The pure rules and tests that exist keep passing. The only existing tests that may change are the ones named in design.md R12. Never weaken a test to make it pass.
      - Kiro runs no command. At the checkpoint give the User these two commands, one at a time, each on one line, from `apps/shot-rail`: `npm.cmd test`, then `npm.cmd run build`. The User pastes both outputs. Report the counts of tests passed, failed and skipped from the pasted output only. If the output is missing or cut off, ask again. Do not say the sub-task is done until the User has pasted passing results (and, where the sub-task says so, has looked at the page).
      - Each sub-task ends with what was NOT tested: always the look in a real browser, the WebGL output and the feel of the controls, plus the items the sub-task names.
      - After editing a `.ts` file check the editor diagnostics for it (say so if they are not visible). Before marking the sub-task done, open every `.ts` file touched, check that each relative import ends in `.js`, and list the files checked. After the checkpoint add one short entry to `apps/shot-rail/docs/build-notes.md`.
      - The look is checked against the pictures in `.kiro/specs/shot-rail/restyle/` (`L1-H.png`, `L1-H-move.png`, `L1-H-1280.png`, `spark-reference.png`, `spark-nose.png`). They are illustrative, not pixel-exact; their numbers are samples.
      - If something in `restyle-brief.md` or `design.md` conflicts with the repository, stop and ask the User.
    - _Requirements: 3.1, 3.19, 3.20, 5.6, 6.5, 7.4, 8.16, 11.7, 11.12, 12.7, 17.3 to 17.19, 18.1, 18.2, 19.2, 21.9_
    - [x] 36.4.1 Group 1: tokens and palette (design R1)
      - Files it may touch: `src/view/palette.ts`, `index.html` (the `:root` block and the `:focus-visible` rule only), `test/view/palette.test.ts`.
      - Write first, in `palette.test.ts` (hand-written): `mixHex('#1d1f21', '#f2f2f1', 0.10)` is `#323436`, with 0.62 it is `#a1a2a2`, `mixHex('#17181a', '#ff8a1f', 0.18)` is `#412d1b`; `hexNumber('#20242a')` is `0x20242a`; bad input throws naming the value. The ratio table of `restyle-brief.md` section 2 (text on panel 15.86, page 17.12, control 13.73, view 14.76; muted on panel 8.36, page 9.02, view 7.78, control 7.24; accent text on panel 8.91 and on the selected tint 6.51; text on accent at the three gradient stops 9.49, 7.10, 5.76; warning on panel 5.98, on page 6.45; accent on panel 7.54, strong on panel 3.47, strong on control 3.01, the orange fill on panel 6.80, the focus ring on panel 15.86), each within 0.01, replaces the three old hand-worked ratios. The 4.5 and 3 floors run over the new `TEXT_PAIRS` and `NON_TEXT_PAIRS`. The `:root` table gains `--accent`, `--accent-text`, `--on-accent` and the three gradient stops, and `--accent-gradient` is checked for `145deg` and the three stops in order. The stray-colour check skips `car-profile.ts`.
      - Then: `palette.ts` gets the R1 tokens and exports (`ACCENT`, `ACCENT_GRADIENT_START`, `_MID`, `_END`, `ACCENT_TEXT`, `TEXT_ON_ACCENT`, `SELECTED_TINT`, `CAR_MARKER`, the stage exports in number form), `mixHex`, `hexNumber`, the new pair lists, the new values of `WARNING`, `FOCUS_RING` and `MAIN_CAMERA`, and the `LEGACY_*` exports for every old colour literal that a view file still holds (R1 lists them). `FINDING_MARK` and `CAR_*` stay until 36.4.5b and 36.4.9c. `index.html`: the `:root` values, and the new variables `--accent`, `--accent-gradient`, `--accent-text`, `--on-accent`, `--selected-tint`, `--caption-bg`, `--glow`. The first `:focus-visible` rule keeps `outline: 2px solid var(--focus)`. Change no other CSS.
      - Source line it should catch: change `ACCENT_GRADIENT_MID` in `palette.ts` only, or change `--panel-bg` in `index.html` only.
      - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: `palette.test.ts` passes, and every other test file passes unchanged.
      - The User checks by eye: the page still opens and works in its old layout, now with the black and orange colours and no teal or amber.
      - Not tested: how every old CSS rule reads with the new tokens; the look in a real browser.
      - _Requirements: 17.6, 17.12, 17.13, 19.2_
    - [x] 36.4.2 Group 2: layout shell (design R2)
      - Split in three: 36.4.2a (the pure sizing rule), 36.4.2b (the page structure that uses it) and 36.4.2c (the small-window notice).
      - [x] 36.4.2a The sizing rule (pure)
        - Files it may touch: `src/view/layout-rules.ts` (add only; its existing exports and tests are untouched), `test/view/layout-rules.test.ts`.
        - Write first (hand-written, design R2 and Property 16): 1366 x 640 gives centre 794, main 794 x 446, filmstrip 54, timeline 96; 1280 x 640 gives 708, 708 x 398, 70, 112; 1340 x 640 gives 768, 768 x 432, 68, 110; 1336 x 640 gives 764, 764 x 429, 70, 112; 1920 x 1080 gives 1348, 1348 x 758, 70, 112; 2560 x 640 gives 793, 793 x 446, 54, 96; 1000 x 500 equals the 1280 x 640 row; 1366.9 x 640.4 equals the 1366 row; `NaN` and `Infinity` throw naming the value. A sweep of every width from 1280 to 2600 at height 640 checks the invariants of Property 16 with plain comparisons.
        - Then: `computeLayoutSizes(viewportWidth, viewportHeight)` and its named constants, exactly as R2 states.
        - Source line it should catch: use `Math.round` instead of `Math.floor` for `mainHeight` (1366 then gives 447), or drop the clamp to 70.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: `layout-rules.test.ts` passes with the new rows and every other test file passes.
        - The User checks by eye: nothing (no visible change yet).
        - Not tested: that the numbers fit the real window; the 1366 x 640 and 1280 x 640 budgets are assumed, not measured.
        - _Requirements: 17.1, 17.5, 17.11_
      - [x] 36.4.2b The layout shell
        - Files it may touch: `src/view/layout.ts` (`applySizes`), `index.html` (the grid, `#stage-frame`, the regions and their ids), `src/view/hints.ts` (a `title` on the dismiss button only), `src/main.ts` (container ids only).
        - Then (the sizing rule from 36.4.2a is the only logic; no new pure rule): `applySizes()` writes `--centre-w`, `--main-w`, `--main-h`, `--filmstrip-h` and `--timeline-h` at start and on `resize` (one `requestAnimationFrame` per burst). `index.html`: the three columns `244px var(--centre-w) 280px`, `gap: 12px`, panels with radius 12, rails with `overflow-y: auto` (never `overflow: hidden`), the wrapper `#stage-frame` around `#stage` with the caption pill and the first-time hint strip as its siblings, the Timeline and Status_Block regions under the main view (`#status` and `#term-hint` with the labels "Status" and "Hint"), the right rail with its three panels holding the existing `#grid`, `#overview` and the readout container. `#stage` keeps its `tabindex`, `role` and `title`; `#mode-hint`, `#mode-hint-text` and `#mode-hint-dismiss` keep their ids. Only structure and sizes change; no component is restyled yet. Decisions made while building it: the old Shot strip section is kept in the page but `hidden` until 36.4.5c (visible, it would push the page past 640 px); the caption pill over the main view says "Main camera view" with no camera id yet (the id needs wiring in `main.ts`, left for a later task); the old media query for narrow windows is removed (below 1280 x 640 is out of scope); `main.ts` needed no change because no container id changed.
        - Source line it should catch: delete the `:focus-visible` rule or add `overflow: hidden` to the new CSS (the existing focus-ring test fails).
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye (a browser window at 1366 x 640 and at 1280 x 640): three columns and no page scroll; the main view about 794 x 446 and 708 x 398; the Timeline directly under it; the Status line and Hint line under the Timeline; the first-time hint over the bottom of the main view; play, the tiles, the controls and the readout still work.
        - Not tested: the look; a real window resize; the 1366 x 640 and 1280 x 640 assumptions (not measured).
        - _Requirements: 17.1, 17.2, 17.5, 17.9, 17.11, 18.3_
      - [x] 36.4.2c Small-window notice (design R2, Requirement 17.19)
        - Files it may touch: `src/view/layout-rules.ts` (add only), `src/view/layout.ts`, `index.html`, `test/view/layout-rules.test.ts`.
        - Write first (hand-written, design R2): `windowSizeNotice(1280, 600)` is `null`; `(1366, 645)` is `null`; `(1366.9, 640.4)` is `null`; `(1279, 700)` is the sentence `This app works best in a desktop window of 1280 x 640 or larger. Your window is 1279 x 700. Make the window larger, or zoom the page out (Ctrl and minus).`; `(1350, 599)` is the same sentence with `1350 x 599`; `(1093, 590)` is the sentence with `1093 x 590`; `NaN` and `Infinity` throw naming the value. `NOTICE_MIN_HEIGHT_PX` is 600 and `MIN_VIEWPORT_HEIGHT_PX` is still 640 (one check each).
        - Then: `NOTICE_MIN_HEIGHT_PX` (600) next to the other layout minimums, and `windowSizeNotice(width, height)` in `layout-rules.ts`; in `layout.ts`, the notice element handling inside the same one-`requestAnimationFrame`-per-burst callback as `applySizes` (text written only when it changes, hidden when the function returns `null`, hidden for good after Dismiss, nothing stored); in `index.html`, `#window-notice` (`position: fixed` at the top, `--panel-bg`, 1 px `--accent` border, `role="status"`, the sentence and a Dismiss button with an accessible name and a `title`). The notice never changes the layout. Decisions made while building it: an `onViewportChange(listener)` hook was built here for the Readout's "More" default and removed again on 1 December when that rule was dropped (it had no caller); when Dismiss is pressed while it has focus, focus goes to `#stage`, as `hints.ts` does; the text is cleared when the notice hides, so a notice that comes back is announced again.
        - Source line it should catch: use 640 instead of `NOTICE_MIN_HEIGHT_PX` in the function (the 1280 x 600 row then gives text instead of `null`), or write the window size as `H x W`.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: `layout-rules.test.ts` passes with the new rows and every other test file passes.
        - The User checks by eye: at 1280 x 640 or larger there is no notice; shrink the window below 1280 wide (or below 600 high): the strip appears at the top with the real window size, the page layout does not move; Dismiss hides it; making the window larger and then smaller again does not bring it back; reload brings it back when the window is small; between 600 and 639 high there is no notice.
        - Not tested: the look of the strip; screen-reader announcement; the browser's zoom behaviour (Ctrl and minus); nothing stored (by reading the code only).
        - _Requirements: 17.11, 17.19, 18.1_
    - [x] 36.4.3 Group 3: left rail (design R3)
      - Split in three: 36.4.3a (pure texts and icons), 36.4.3b (the Angle-mode rail), 36.4.3c (the Move-mode panel and the check squares).
      - [x] 36.4.3a Pure texts and the first icons
        - Files it may touch: `src/view/controls-rules.ts`, `src/view/icons.ts` (new: x, plus, check), `test/view/controls-rules.test.ts` (a new file: `controls-rules.ts` had no test file, so only the two new functions are tested).
        - Write first (hand-written): `shotLengthHelpText(240)` is `Whole number from 60 to 600. 240 frames last 8 s.`, 60 gives `... 60 frames last 2 s.`, 90 gives `3 s`, 100 gives `3.33 s`, 600 gives `20 s`; `withKeyHint('Bearing: the direction the camera stands, measured from north.', '(Up/Down)')` is that text followed by a space and `(Up/Down)`, and an empty hint returns the tooltip unchanged.
        - Then: the two functions, and `icons.ts` with the path data of R9 for x, plus and check (inline SVG, `stroke="currentColor"`, `aria-hidden="true"`; DOM code, so no test imports it).
        - Source line it should catch: format 100 frames as `3.3 s`, or drop the space before the key hint.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: `controls-rules.test.ts` passes with the new rows and every other test file passes.
        - The User checks by eye: nothing (no visible change yet).
        - Not tested: the icons' look; `icons.ts` has no test.
        - _Requirements: 17.3, 18.1, 18.2_
      - [x] 36.4.3b The Angle-mode rail
        - Files it may touch: `src/view/controls.ts`, `src/view/samples-menu.ts` (the tooltip key text only), `src/view/layout-rules.ts` (`TERM_BINDINGS` element id only), `src/view/icons.ts`, `index.html`, `src/main.ts` (the lens squares replace the lens select; the camera chips).
        - Then: the segmented mode control (the existing `aria-pressed` buttons with the A and M chips); the camera chips (3 columns, id only, the 24 px wide remove button with the x icon, `aria-label` and `title` "Remove cam-2", hidden on the main chip, the Add chip, dashed empty slots, the active chip in the selected tint with an accent border and weight 600); the header "Placement of cam-1" and the three fields with `withKeyHint` tooltips; the four lens squares and the 24 px slider, "Custom · N mm" beside the Lens header between presets; the section-header key chips (Cameras `1 to 6`, Lens `L` and `+ -`); the Sample shot tooltip with `(Up/Down)`; the rail's item gap 6 px. `mode-panels-rules.ts` is unchanged.
        - Decisions made while building it, and four small pure rules added to `controls-rules.ts` with hand-written tests first (the task text said none were new): `keyChipText(...actions)` ("A", "L", "+ -"), `lensCustomText(mm)` ("Custom · 42 mm" or ""), `cameraChipLabel(id, isMain, shotType)` and `cameraChipTitle(id, isMain, slotIndex)`. The visible distance label is "Distance (m)" as in the brief; its accessible name is "Horizontal distance (m)" (Requirement 7.3 says the control is labelled as the horizontal distance; the two disagree, the User decides). The lens slider's visible label and its "35 mm" value text are removed (its accessible name keeps the key). The "Settings below apply to cam-1." note is removed (the Placement header says it). The old `#controls-column button[aria-pressed]` white-border rule is deleted. `#lens` and `lensSelect` are gone from `main.ts`.
        - Source line it should catch: none new beyond the four rules above (drop the `Custom` text, or give the main chip's tooltip the wrong slot key); the existing `controls-rules` and `mode-panels-rules` tests must keep passing.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye (Angle mode, against `L1-H.png`): chips, fields, lens squares and slider; the lens squares, the slider, the wheel and the L, + and - keys still change the lens and the "Custom" text; chip clicks and the keys 1 to 6 select cameras; Add and the x work; the rail does not scroll at 1366 x 640 and 1280 x 640 (the design leaves about 4 px spare).
        - Not tested: the rail height measured (arithmetic only); the focus ring; the look.
        - _Requirements: 4.11, 7.2, 7.13, 17.3, 17.14, 17.15, 18.1, 18.2_
      - [x] 36.4.3c The Move-mode panel and the check squares
        - Files it may touch: `src/view/controls.ts`, `src/view/guides-view.ts` (`createGuideToggle` markup only), `src/view/icons.ts`, `index.html`, `src/main.ts` (only if an id changes).
        - Then: the "Main camera: cam-1" line, the 2 x 2 Shot_Type squares (they replace the select; the S key still cycles through the same handler), the Frames field with the `shotLengthHelpText` line below it (updated as the field changes), and the Thirds and Safe area squares: a native checkbox with `appearance: none`, 32 x 32, the check mark drawn only when the box is ticked (stroke 2.4; changed in task 57, it was first drawn in both states, stroke 2.4 on and 1.75 off; an unticked box is an empty square with the control fill and the strong border), the optional key chip after the label, the tooltip always ending with the key. If the row does not fit in the real browser, drop the `keyText` argument and say so.
        - Decisions made while building it: one pure rule added with its hand-written test first, `shotLengthHelpForTyped(raw)` (the help line for valid typed text, `null` otherwise, so the last valid line stays); `src/main.ts` is touched for the two `createGuideToggle` calls only (plain labels "Thirds" and "Safe area", the key in the tooltip through `withKeyHint(..., keyHint(...))`), not for an id; the T and G key chips are not used because my estimate of the row is about 238 px of content against 218 px of rail (design R3 allows the tooltip fallback, and the brief's picture has no chips there); the visible "Guides" label is removed (the row is a `role="group"` named "Guides"); the Frames field gets a tooltip it did not have.
        - Source line it should catch: format 100 frames as `3.3 s` in the help line (`shotLengthHelpForTyped('100')` fails); the existing guide, controls and keyboard tests must keep passing.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye (Move mode, against `L1-H-move.png`): the shot type squares, the Frames field and its help line (60, 100, 240, 600 and a refused 59); the T and G keys and the two squares; whether the Thirds and Safe area row fits with its key chips.
        - Not tested: the Thirds and Safe area row width (cannot be tested); the focus ring; the look.
        - _Requirements: 8.1, 8.8, 8.9, 8.16, 17.3, 17.14, 17.15, 18.2_
    - [x] 36.4.4 Group 4: the dock (design R4)
      - Files it may touch: `index.html`, `src/view/icons.ts` (capture, info), `src/view/capture.ts` and `src/view/about-panel.ts`, `src/main.ts` only if an id changes. The User approved the edits to `capture.ts` and `about-panel.ts` (they were not in the first draft of design R11): each sets `textContent` on its button and would wipe the disc and label, so the edit is one line each: set the title and leave the markup alone when the button already has children.
      - Write first: nothing pure (the tooltips are the existing ones). Tests first are stylesheet checks in `test/view/focus-ring.test.ts`: both are real `<button>` elements with their ids, each has its own accessible name and one `aria-hidden` icon, the discs are 44 px circles and the dock gap is 22 px. Decisions made while building it: the icons are inline `<svg>` in `index.html` (the one-line edits in `capture.ts` and `about-panel.ts` leave the markup alone, so the markup must already be there), so `icons.ts` is not touched; the dock is 64 px high against about 66 px for the two plain buttons (estimate), so the rail does not grow.
      - Then: the two round `<button>` elements, 22 px apart, ids `capture-button` and `about-button` unchanged. Capture: the 44 px gradient disc with the capture icon, the 3 px panel gap and the 1.5 px accent ring at 70 percent, the glow, the label "Capture" in accent text weight 600 and the `C` chip. About: the 44 px `--control-bg` disc with the info icon, the label "About" and a `?` chip. The focus ring goes round the whole button.
      - Source line it should catch: none new; the existing focus-ring test must keep passing.
      - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
      - The User checks by eye: both buttons against `L1-H.png`; clicking Capture saves a PNG; the C key and the ? key; the About panel opens and closes and focus returns to its button; the focus ring.
      - Not tested: the PNG download (the User's own check); the look.
      - _Requirements: 13.1, 17.3, 18.1, 18.2, 21.7_
    - [x] 36.4.5 Group 5: Timeline (design R5)
      - Split in three: 36.4.5a (pure rules), 36.4.5b (transport, ruler, playhead, diamonds), 36.4.5c (the Filmstrip, pointer scrubbing and the hover guide).
      - [x] 36.4.5a Pure rules
        - Files it may touch: `src/view/timeline-rules.ts` (add; the old counter function stays until 36.4.5b), `src/view/shot-strip-rules.ts`, `src/view/cover-size-rules.ts` (new), `src/view/icon-button-rules.ts` (new), and a test file for each in `test/view/`.
        - Write first (hand-written; design Properties 17 and 21): `buildTimeTexts(240)`: `pill[96]` is `Frame 96 · 3.20 s`, `pill[150]` is `Frame 150 · 5.00 s`, `pill[239]` is `Frame 239 · 7.97 s`, `readout[96]` is `96 / 239 · 3.20 s`, and for every length from 60 to 600 every pill has the frame first and two decimals; `rulerTicks(239)` ticks every 15 frames and labels 0, 60, 120 and 180 only; `rulerLabelVisible` is false for a label whose box, widened by 4 px, overlaps a pill and true when it clears by more than 4 px; `pillCentre` never lets the pill leave the track; `stripChipText(143)` is `143`; `coverRenderSize(102, 54, 1)` is 102 x 58, `(88, 70, 1)` is 125 x 71, `(124, 72, 1)` is 128 x 72, and the pixel-ratio cap applies; `iconButtonText` gives `Step back (Left arrow)`, `Play (Space)`, `Pause (Space)`, `Step forward (Right arrow)` and `Remove cam-2`, and a test finds `toggle-play`, `step-back` and `step-forward` in `PRIMARY_KEYS` of `logic/key-map.ts` and compares their keys with those names.
        - Then: the five functions (and the display-name table in `icon-button-rules.ts`).
        - Decisions made while building it: there was no `test/view/timeline-rules.test.ts` and no old "Frame 12 of 239 (0.40 s)" test (design R12 expected one; `buildFrameCounterTexts` had no test), so `timeline-rules.test.ts` is a new file and nothing is replaced; `buildFrameCounterTexts` stays until 36.4.5b swaps `timeline.ts` over. The signatures chosen: `coverRenderSize(boxWidth, boxHeight, devicePixelRatio, dprCap = DEVICE_PIXEL_RATIO_CAP)` (the third argument is the raw pixel ratio, capped inside); `iconButtonText('step-back' | 'play' | 'step-forward', playing)`; `removeCameraText(cameraId)` for the x on a chip (separate from `iconButtonText` because it needs the id). A ruler label is shown only when its gap to the pill box is more than the 4 px margin (a gap of exactly 4 hides it). New test files: `timeline-rules.test.ts`, `cover-size-rules.test.ts`, `icon-button-rules.test.ts`; `shot-strip-rules.test.ts` gets the `stripChipText` rows.
        - Source line it should catch: use `toFixed(1)` for the seconds, change the Left arrow key in `key-map.ts` without the name, or compute the cover width from the height only.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: the four test files pass and every other test file passes.
        - The User checks by eye: nothing (no visible change yet).
        - Not tested: anything in a browser.
        - _Requirements: 11.7, 12.2, 12.3, 17.16, 18.1, 18.2_
      - [x] 36.4.5b Transport, time readout, ruler, playhead, diamonds
        - Files it may touch: `src/view/timeline.ts`, `src/view/timeline-rules.ts` (delete the old counter function and rewrite its test), `src/view/icons.ts`, `src/view/palette.ts` (delete `FINDING_MARK`), `index.html`, `src/main.ts` (Timeline wiring only).
        - Then: the three round buttons (step back 34, play 46 with the 3 px gap and 1 px ring, step forward 34; the play icon swaps with pause; names, tooltips and `aria-label` from `iconButtonText`; the step buttons call the same function as the Left and Right keys, pause and never start playback); the time readout pill; the ruler with ticks and labels (a label hidden when it would touch a pill); the playhead (2 px accent line, 10 px dot, gradient pill with `pill[frame]`, moved with `transform`, nothing created per frame); the finding diamonds (10 px, warning colour, `aria-hidden`, `title` "Finding at frame N") and a visually hidden text summary; the panel height `--timeline-h`; the scrub `<input type="range">` stays, transparent and laid over the (still empty) Filmstrip area, with native pointer handling for now.
        - Decisions made while building it: stylesheet and source checks first, in `test/view/focus-ring.test.ts` (no Timeline rule sets overflow; `.tl-pill` is `PILL_WIDTH_PX` wide; the step buttons are 34 px and the play button 46 px, round; the scrub input is never made invisible with opacity or display; the diamonds use `var(--warning)`; `timeline.ts` uses the pure rules and not `buildFrameCounterTexts`); `buildFrameCounterTexts` is removed because nothing uses it; the playhead and pill transforms are strings built once per shot and per track width (a `ResizeObserver` on the track), not per frame; `createSolidIcon` is added to `icons.ts`; `palette.ts` loses `FINDING_MARK`; the filmstrip area is an empty box in the view colour with the scrub slider over it until 36.4.5c.
        - Source line it should catch: none new (36.4.5a covers the rules); the existing playback, mapper and focus-ring tests must keep passing.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes (the old counter test is replaced).
        - The User checks by eye (against `L1-H.png`): the buttons and icons, the readout `96 / 239 · 3.20 s` style, the playhead pill, the ruler and the diamonds; Space, Left and Right; the step buttons pause and the app never starts playing by itself; the hover Hint line for the icon-only buttons comes with 36.4.6b.
        - Not tested: the look; the hover Hint (not built yet); the focus rings.
        - _Requirements: 11.7, 11.8, 11.9, 11.12, 11.13, 11.14, 17.16, 18.1, 18.2, 19.4_
      - [x] 36.4.5c Filmstrip, pointer scrubbing and hover guide
        - Files it may touch: `src/view/shot-strip.ts`, `src/view/shot-strip-rules.ts`, `src/view/timeline.ts` (pointer handling and the hover guide), `index.html`, `src/main.ts` (the strip container and the seek callback).
        - Then: the six pictures as `<button aria-label="Go to frame 143">` in the Timeline (grid, 2 px gaps, outer radius 10 on the first and last picture only, `object-fit: cover`, render size from `coverRenderSize`, redraw on `ResizeObserver`), each with its frame chip; the old Shot_Strip section is removed from the page; the scrub input `pointer-events: none`; the filmstrip container handles `pointerdown`, `pointermove` and `pointerup` with `setPointerCapture` (movement over 4 px is a drag and scrubs through the same path as the slider; a press and release is a click and seeks to that picture's frame; the click after a drag is cancelled); the hover guide (1 px dashed `--text` line and the outlined pill with `pill[frame]`, shown on pointer hover only and hidden while dragging).
        - Decisions made while building it: two pure rules added with hand-written tests first (`frameAtPosition(x, trackWidth, lastFrame)` and `dragExceedsThreshold(startX, x)` with `DRAG_THRESHOLD_PX` 4), and stylesheet and source checks in `focus-ring.test.ts`; the pictures' container is the `div` with id `strip` that `timeline.ts` makes inside the filmstrip, so `main.ts` is not changed; the pointer is captured only once a press becomes a drag (capturing at the press would send the click to the filmstrip and not to the picture button); the hover guide is for a mouse or a pen, not a finger; the scrub slider comes first in the page order and is drawn above the pictures; the old Shot strip section is removed from the page, and the picture borders and caption colours leave `shot-strip.ts` (the 3D colours there stay for 36.4.8). The pill is 128 px and a ruler character 6 px after measuring in a browser (see the 5b build note).
        - Source line it should catch: none new; the existing `strip-frames` and `shot-strip-rules` tests must keep passing.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye: six pictures with the chips 0, 48, 96, 143, 191, 239 at 240 frames and distinct frames at 60 and 600; drag scrubs; a click on a picture jumps to its own frame; Tab to a picture then Enter; the hover guide position and text; the Left, Right, Home and End keys on the scrub input; at 1280 the pictures are 88 x 70 (a centre crop).
        - Not tested: the hover guide position (the User's eye); drag feel; the look.
        - _Requirements: 11.3, 11.7, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 17.16_
    - [ ] 36.4.6 Group 6: Status_Block, Motion_Check_Button and popover, Readout (design R6, R7)
      - Split in three: 36.4.6a (pure rules), 36.4.6b (Status_Block, hover Hint, button, popover), 36.4.6c (the Readout).
      - [x] 36.4.6a Pure rules
        - Files it may touch: `src/view/motion-check-button-rules.ts` (new), `src/view/readout-rules.ts`, and their tests in `test/view/`.
        - Write first (hand-written): `motionCheckButtonState(2, false)` text `Motion check · 2 findings`, `(1, false)` `Motion check · 1 finding`, `(0, false)` `Motion check · no findings` with no diamond, and a failed check `Motion check · could not run` with a diamond; `angleRowText('high angle', 206)` is `High angle · 20.6°`; `framingRowText('medium', 56)` is `Medium · 56%`; the Angle and Framing row tooltips are the term line followed by the cut-off text.
        - Then: the functions. `READOUT_LABELS` keeps its entries until 36.4.6c.
        - Source line it should catch: drop the singular or format the elevation with two decimals.
        - Decisions made while building it: there was no `test/view/readout-rules.test.ts`, so it is a new file that tests only the new functions (design R12 expected an existing one); two more small pure functions with hand-written tests, `angleRowTooltip(label)` and `framingRowTooltip(label)` (the explanation, then `Cut-off: ...` and a full stop), because the task asked for the tooltips as text; `motionCheckButtonState(count, failed)` returns `{ text, showDiamond }` (no diamond means the strong border, a diamond the warning border); the row texts take the whole-number keys the Readout already uses (`valueKey`), so the text changes only when the shown number does. No CSS or DOM in this sub-task, so no stylesheet check applies.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: the new tests pass and every other test file passes.
        - The User checks by eye: nothing.
        - Not tested: anything in a browser.
        - _Requirements: 9.7, 17.4, 17.17, 17.18_
      - [x] 36.4.6b Status_Block, hover Hint, Motion_Check_Button and popover
        - Files it may touch: `src/view/motion-check.ts`, `src/view/layout.ts` (the hover Hint listeners), `index.html`, `src/main.ts`.
        - Then: `layout.ts` also copies the nearest `title` into `#term-hint` on `pointerover` and restores the focused element's title (or the placeholder) on `pointerout`; the Status_Block has line 1 "Status" and the message plus the Motion_Check_Button at the right, line 2 "Hint" and the hint on one line (`white-space: nowrap; text-overflow: ellipsis; overflow-x: clip`, never `overflow: hidden`); `motion-check.ts` is rewritten as the 28 px button (`aria-expanded`, `aria-controls`, warning border and diamond, chevron) and the popover (360 wide, at most 220 high, `overflow-y: auto`, above the button, right-aligned, rows from `buildMotionCheckRows`, each finding with a frame a `<button>` that calls the Timeline's `seekTo`); Esc closes it with `preventDefault` and `stopPropagation` and returns focus to the button, an outside `pointerdown` closes it (focus returns only if it was inside), Tab out of it closes it; a visually hidden `role="status"` text is rewritten only when the rows change; the code keeps the line `label.textContent = row.severityLabel`. The old list and its heading are removed.
        - Decisions made while building it: stylesheet and source checks first, in `test/view/focus-ring.test.ts` (9 checks: no overflow rule on `#status-block`, `#status-line` or `#motion-check-box`; the Hint line clips with `overflow-x: clip`; the button is 28 px with a warning border; the popover is 360 wide, 220 high at most, above the button; `label.textContent = row.severityLabel`; `aria-expanded`, `aria-controls`, no live list; Esc in the capture phase with `stopPropagation`; `pointerover` and `pointerout` in `layout.ts`). Line 1 of the Status_Block is a flex row: `.status-text` (`max-height: 34px; overflow-y: clip`, replacing the old `overflow-y: auto`, which would have cut the popover off) and `#motion-check-box` (`position: relative`, no overflow). The chevron is a line icon in `icons.ts`. `main.ts` passes `#motion-check-box`. Hover ignores touch; `pointerout` restores the focused control's title or the placeholder. Esc is registered on open and removed on close. An outside press returns focus to the button only if it was inside the popover; Tab out closes it without moving focus. The popover stays open after a finding is activated. The User ruled on the Distance chip (Requirement 7.3): the accessible name stays "Horizontal distance (m)" with the visible label "Distance (m)" (the visible label is contained in the name, and the name tells a screen-reader user it is not the Readout's straight-line distance). Closed.
        - Source line it should catch: remove `label.textContent = row.severityLabel` (the existing focus-ring test fails).
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye: the button text with findings (a sample that has them) and with none, if a shot without findings can be made; open, Esc, outside click, Tab out, focus return and `aria-expanded` (browser tools); clicking a finding moves the Timeline and pauses; the popover position above the button; hovering step back, play and step forward shows `Step back (Left arrow)`, `Play (Space)` and `Step forward (Right arrow)` in the Hint line; the first-time hint's Esc is not triggered by the popover's Esc.
        - Not tested: the popover position and the hover Hint (the User's eye); screen-reader output; the look.
        - _Requirements: 8.16, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 17.4, 18.1_
      - [x] 36.4.6c The Readout and the About notes
        - Decision of 1 December: the Readout has exactly four rows and no "More" button; the "commonly said" notes, their sources and the cut-off sentence are shown in the About_Panel instead (design R7 and R7a, Requirements 5.8, 17.18, 21.9).
        - Files it may touch: `src/view/readout.ts`, `src/view/readout-rules.ts`, `src/view/about-panel-rules.ts`, `src/view/about-panel.ts`, `apps/shot-rail/docs/sources.md` (its "Notes shown in the app" table only: it now says the About panel shows the notes, not the Readout), `index.html`, `src/main.ts` (the readout container id only).
        - Write first (hand-written, design R7a and Property 22), in `test/view/about-panel-rules.test.ts`: every source id used by a note in `ANGLE_NOTES` has a readable name in `SOURCE_NAMES`; `docs/sources.md` (read as text) contains each of those ids and each readable name; the About text has one "Commonly said" line for each of low angle, eye level and high angle, none contains a raw source id, and the overhead line is exactly `Overhead: no note, because no usable source was found.`; `noteSourcesText` throws naming an unknown id. The existing rows of that file (the six approved statements) must keep passing. In `test/view/readout-rules.test.ts`: the row texts of 36.4.6a stay; any row that fixes the old eight labels is removed with its label.
        - Then: `SOURCE_NAMES` and `noteSourcesText` in `about-panel-rules.ts`, and the note lines and the overhead line added as new lines of the "Labels" section (no existing line is reworded; the notes come from `ANGLE_NOTES` in `src/logic/term-text.ts`, which is not changed); `about-panel.ts` draws them; the Readout: the four rows (Angle `High angle · 20.6°`, Framing `Medium · 56%`, Field of view the horizontal value with the vertical value in its tooltip, Distance the Straight_Line_Distance), each value still focusable and each row's tooltip with its cut-off; no "More" button, no note, no sources, no cut-off sentence; the existing "write text only when it changes" rules kept; the rows and labels no longer used are deleted with their tests (R12); the right rail is Camera views (283), Readout (150) and the Stage_Overview taking the rest.
        - Decisions made while building it: tests first (14 in `about-panel-rules.test.ts`, 4 in `readout-rules.test.ts`, 6 in `focus-ring.test.ts`). `SOURCE_NAMES` maps each id to a list of readable names (the low-angle row has two sources, Wikipedia and Perkins), each name a word-for-word piece of `docs/sources.md`, and the test reads that file as text. The note lines read `Low angle · Commonly said: ... Sources: name; name.` (the note text from `ANGLE_NOTES` already starts with "Commonly said"); the order is low angle, eye level, high angle, overhead; the overhead line is built from the label because it has no entry. They are added after the cut-off sentence in the "Labels" section, so no existing line is reworded; `about-panel.ts` is not changed (it already draws every line of a section). `READOUT_LABELS` keeps only the four labels; `sourceLine` and `SOURCE_PREFIX` are deleted (nothing uses them); `fieldOfViewRowTooltip(verticalKey)` is the one new pure function. `readout.ts` is rewritten: four `.ro-row` rows (20 px, 4 px gap), each value focusable, text and tooltip written only when the label or the shown number changes. `#readout-column` is `flex: 0 0 150px` with no overflow rule. Camera views keep their natural height until 36.4.7a, so the Stage_Overview does not yet take exactly the height R7 gives it. `main.ts` is not changed (the container id stays `readout-column`).
        - Source line it should catch: delete a name from `SOURCE_NAMES`, or show the id instead of the name in a note line; the existing `readout-rules` and `shot-measures` tests must keep passing apart from the rewritten label rows.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye: the Readout has four rows (Angle, Framing, Field of view, Distance) against `L1-H.png`, and nothing else; the Distance is the straight-line distance (8.5 m for height 3.0 and distance 8.0); hovering a row shows its cut-off in the tooltip and in the Hint line; the Stage_Overview takes the freed height (about 159 px at 1366 x 640 and 1280 x 640, about 271 px at 1350 x 752) and the right rail does not scroll; open About (the ? key or the button): the "Labels" section has the cut-off sentence, three notes marked "Commonly said" (low angle, eye level, high angle) each with readable source names (no ids), and the line "Overhead: no note, because no usable source was found."; the User approves the new About block, as in task 42.3.
        - Not tested: the look of the About block; the right-rail heights (arithmetic only).
        - _Requirements: 5.6, 5.7, 5.8, 6.5, 7.3, 7.4, 17.4, 17.17, 17.18, 21.9_
    - [ ] 36.4.7 Group 7: right rail (design R7)
      - Split in two: 36.4.7a (the Camera views tiles), 36.4.7b (the Stage_Overview).
      - [x] 36.4.7a Camera views tiles
        - Files it may touch: `src/view/coverage-grid.ts`, `src/view/coverage-grid-rules.ts` (only if the Add tile needs a rule, with its test written first), `index.html`, `src/main.ts` (the Add callback and the Move-mode message).
        - Then: 2 columns of 6 slots, each 72 high, radius 8, 1 px `--border`, the canvas filling the tile (`object-fit: cover`, size from `coverRenderSize`), a caption strip with the id only; the Main tile with a 2 px accent border, a caption on the selected tint with weight 700 and a "Main" badge (gradient, `--on-accent`, 12 px, 700, radius 4); the tile's `aria-label` (for example `cam-1, high angle, medium, main camera`) and `title` (`cam-1: High angle · Medium`) rewritten only when the labels change; the "Add camera" tile (same callback as the Add chip, refused with the 6-camera message when full) and dashed empty slots; in Move mode the tiles are hidden and `#grid-move-message` shows 'Camera views are shown in Angle mode (key A).'.
        - Decisions made while building it: a new pure rule set in `coverage-grid-rules.ts` with hand-written tests first in the new `test/view/camera-tile-rules.test.ts` (16): `TILE_SLOT_COUNT` (6), `tileSlots(count)` (Add tile while under 6, then empty slots; with six cameras there is no Add tile, because all six places are cameras), `tileAriaLabel` and `tileTitle`; stylesheet and source checks in `focus-ring.test.ts` (12). The panel is 283 px from its own parts (26 + a 28 px header with `line-height: 20px` + a 229 px `#grid`), so it is natural height in Angle mode and shrinks to its header and message in Move mode; `overflow-x: auto` is removed from `#camera-views-panel`. All tile styling moves from inline styles to `.cg-*` CSS in palette tokens (`.cg-tile`, `.cg-canvas`, `.cg-caption`, `.cg-badge`, `.cg-add`, `.cg-empty`); `TILE_BORDER_*` and `CAPTION_*` constants are deleted from `coverage-grid.ts`; the 3D colours there stay for 36.4.8. The tile picture is sized with `coverRenderSize` from the measured box (124 x 72) and drawn again on a `ResizeObserver` change; `lastRig` and `lastFrame` are plain fields, so a draw makes no object. The name and tooltip are written only when a label or the main camera changes (before the first draw they are the id). `createCoverageGrid` takes a fifth argument `onAdd`; `main.ts` passes `onAddCamera`, which uses `withAddedCamera` and `applySettings` (the Add chip's rule and path) and puts the refusal in the status line. The Move-mode message and its text are unchanged. The `LEGACY_*` colours stay in `palette.ts` (their other users are removed in 36.4.8).
        - Source line it should catch: none new; the existing `coverage-grid-rules` tests must keep passing.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye: the tiles against `L1-H.png`; clicking a tile makes it main and the status line says what changed; hovering a tile shows its angle and framing words in the Hint line; the Add tile; the seventh camera refused; Move mode shows the message.
        - Not tested: the tile names read by a screen reader; the look.
        - _Requirements: 7.1, 7.4, 7.5, 7.11, 17.14, 17.15, 18.1_
      - [x] 36.4.7b Stage_Overview
        - Files it may touch: `src/view/stage-overview.ts`, `src/view/subject-view.ts` (the `carModel` option and the exposed `car` group only), `index.html`, `src/main.ts` (only if wiring changes).
        - Then: the overview is no longer square: on every size change it sets the canvas to its box and calls `computeTopDownFraming` again with the new aspect from the ground points kept at `setLayout`; the car is a flat text-colour square marker on `subjectView.car` (`createSubjectView(roadPoints, { carModel: false })` builds no car mesh); the main camera marker keeps its cone with a page-colour outline cone behind it. The existing `stage-overview-framing` tests stay unchanged.
        - Decisions made while building it: the User's 7a run showed one failing test of mine, so first `firstBareRule(css, selector)` in `focus-ring.test.ts` (3 tests of its own) replaces the "first match" regexes of the `:focus-visible`, `.cam-select`, `#app`, `.dock-disc` and `#dock` checks; the CSS was not changed. Then: 3 hand-written framing cases for a wide box (aspect 2.4) added to `stage-overview-framing.test.ts` (the existing cases are untouched), and 6 stylesheet and source checks in `focus-ring.test.ts`. `#overview-panel` is a flex column (`flex: 1 1 0; min-height: 96px`, no overflow rule); `#overview` is `flex: 1 1 0; min-height: 0` with no `aspect-ratio`, the canvas fills it by CSS, and `stage-overview.ts` sets the canvas to the box's `clientWidth` x `clientHeight` (times the pixel ratio cap) and calls `computeTopDownFraming` again with the box's aspect from the ground points kept at `setLayout`, also resizing the markers. At 1366 x 640 the panel is 159 px and the picture box 105 px (arithmetic). `createSubjectView(points, { carModel: false })` builds no car mesh and `subjectView.car` is exposed; the overview puts a flat text-colour square (5 percent of the view height, face up) on it. The main marker is `MAIN_CAMERA_HEX` (orange) with a `PAGE_BACKGROUND_HEX` outline cone 1.3 x behind it; other markers `OTHER_CAMERA_HEX`; the rail `RAIL_HEX` (same value as before). The overview's background and the road keep their old colours until 36.4.8; the `showMessage` colour is `var(--text)` now. `stage-overview-framing.ts` is unchanged.
        - Source line it should catch: none new.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye: the overview in Angle and Move mode at 1366 and 1280 (the box is not square); the markers, the rails and the car marker follow the shot.
        - Not tested: the look; the colours (36.4.8 moves them to the palette).
        - _Requirements: 17.2_
    - [x] 36.4.8 Group 8: stage colours in the five 3D views (design R8)
      - Files it may touch: `src/view/main-view.ts`, `src/view/coverage-grid.ts`, `src/view/shot-strip.ts`, `src/view/stage-overview.ts`, `src/view/subject-view.ts` (the road only), `src/view/palette.ts` (delete the `LEGACY_*` exports whose last user is gone). `aux-renderer.ts` sets no colour and is not touched.
      - Write first: nothing new; the stray-colour check in `palette.test.ts` is the proof (it fails on any literal that is not a palette value).
      - Then: replace the local colour constants (backgrounds, grid colours, road colours, tile borders, caption colours, marker colours, the `#f2f2f2` in the message helpers) with the palette exports of R1. The guides keep their `rgba()` lines.
      - Decisions made while building it: the User asked for hand tests first, so 8 tests were added to `palette.test.ts` (the stray-colour test is unchanged and not loosened): `palette.ts` exports nothing that starts with `LEGACY_`; the four `CAR_*` colours are still there with their values; none of the nine old colours (`20242a`, `8a93a0`, `4a515c`, `2ee6c4`, `14171b`, `f2f2f2`, `e8e8e8`, `3a3f47`, `d8d8d8`, written out by hand) appears in `index.html` or any view file, as `#` or `0x`; and five rows (one per file) check that `main-view.ts`, `coverage-grid.ts` and `shot-strip.ts` use `STAGE_BACKGROUND_HEX`, `GRID_LINE_HEX` and `GRID_CENTRE_LINE_HEX`, `stage-overview.ts` uses `STAGE_BACKGROUND_HEX`, `subject-view.ts` uses `ROAD_HEX` and `ROAD_CENTRE_LINE_HEX`, and none of them writes a `0x` colour of its own (`subject-view.ts`: no road colour of its own; the car colours stay for 36.4.9c). The code: the local colour constants of the four stage views and the road constants of `subject-view.ts` are deleted and the palette numbers are used; the `#f2f2f2` of the two `showMessage` helpers is `var(--text)`; the nine `LEGACY_*` exports are deleted from `palette.ts`. By the time of this task the other users of the legacy colours were already migrated (the tile border and caption colours in 36.4.7a, the shot-strip captions in 36.4.5c, the overview markers in 36.4.7b), so the last users were `main-view.ts` (`LEGACY_VIEW_BACKGROUND`, `LEGACY_GRID_CENTRE_LINE`, `LEGACY_GRID_LINE`, `LEGACY_TEXT`), `coverage-grid.ts` and `shot-strip.ts` (the same three grid colours), `stage-overview.ts` (`LEGACY_VIEW_BACKGROUND`) and `subject-view.ts` (`LEGACY_ROAD`, `LEGACY_ROAD_CENTRE_LINE`). `aux-renderer.ts` sets no colour and is not touched.
      - Source line it should catch: put `0x20242a` back in `main-view.ts` after its legacy export is deleted (the stray-colour check fails).
      - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
      - The User checks by eye: the main view, the tiles, the filmstrip, the overview and the road use the same dark view colour, grid colours and road colours; the main marker is orange and the others muted; against `L1-H.png`.
      - Not tested: the look of the car (it still has its old colours until 36.4.9c); the look.
      - _Requirements: 17.6, 17.12, 19.2_
    - [ ] 36.4.9 Group 9: the Spark car (design R10)
      - Split in three: 36.4.9a (`car-profile.ts`), 36.4.9b (`car-shading.ts`), 36.4.9c (`subject-view.ts`).
      - [x] 36.4.9a The car profile (pure)
        - Files it may touch: `src/view/car-profile.ts` (new), `test/view/car-profile.test.ts` (new).
        - Write first (hand-written, design R10 and Property 19): `carExtents()` has max |x| at most 0.9, min y at least 0, max y at most 1.4 and max |z| at most 2.2 (the literals, plus one check that `CAR_HALF_EXTENT_X`, `_Y` and `_Z` equal them); the body outline, the cabin outline and `bodyOutlineWithArches` have no crossing edges and one winding; every arch point is inside the original outline and at least 0.1 m below the top edge at its z; the scale functions give 1 at |z| 1.3 and 0.91 at |z| 2.15, and 1 at y 0.89 and 0.8 at y 1.39; every light's centre is within 12 mm of the outline at its z.
        - Then: the data of `restyle-brief.md` section 7 (outline points, arches, cabin, wheels, lights, colours including `#1b2136` and `#fff1dc`) and the pure functions of R10; the sizes the brief does not give (door bars, mirrors, rear trim, the under-body block's y range) are named constants chosen against `spark-reference.png` and checked by the fit tests.
        - Decisions made while building it: (1) All the car colours are defined once in `palette.ts` (`SPARK_BODY` `#ff8a4d`, the roof, window, tyre, side wall, rim disc, spoke, light and shading colours), not as literals in `car-profile.ts`, which only names them (`CAR_COLOURS`); this follows the User's rule of 3 December that the Spark colour is written once in `palette.ts` and no new hex is written elsewhere, and it means the stray-colour test needs no exception for `car-profile.ts` (design R10 allowed one). The old `CAR_*` exports stay for the old car until 36.4.9c. (2) The rounded edge: the brief says "0.035" and also that the prototype measured |x| 0.89, y 1.395, z -2.17 to 2.171; with 0.035 on every side the roof (1.38) would be 1.415, above the 1.4 limit. The file reads 0.035 as the bevel along the width (x) and 0.015 as the bevel in the side view (y and z), which gives |x| 0.897 (the door bars; the body is 0.895), y 1.395 and z -2.17 to 2.165, and a test checks the three against the brief's measured values to within 0.01. Both numbers are named constants (`EDGE_ROUND_X_M`, `EDGE_ROUND_SIDE_M`). (3) Lights, grille and hood line are `PlateSpec` values placed by a segment of the body outline and a fraction along it, then sunk 12 mm along the outward normal (`plateCentre`), so a plate cannot float; the tests check every plate centre is within 12 mm of the outline, that a plate stays on its segment, and that the headlight is within 0.02 m of `outlineYAt` at its z. (4) The sizes the brief does not give are named constants chosen against the pictures and checked by the fit tests: the door bars (0.02 deep, y 0.30 to 0.86, outer face x 0.897), the mirrors (0.10 x 0.07 x 0.12 at x +-0.80, y 0.98, z 0.80), the spoiler lip position (centre y 1.365, z -1.66), the rear trim (1.4 wide, z -2.17 to -2.14), the under-body block's y range (0.01 to 0.27) and the colour of the grille and hood line (the tyre colour). (5) `carModel: false` of `createSubjectView` is untouched in this sub-task (no view file changed). Decisions (1) and (2) are the User's decisions of 3 December 2026. (6) The arch circle is cut by the body bottom 0.07 below its centre, so z is not strictly increasing along an arch: it bulges out to centre +- 0.42 and steps back by up to a few millimetres near the ends (found by the User's run; the test now checks that shape).
        - Source line it should catch: raise the spoiler lip so its top is 1.41, move a wheel to x 0.80, or put a headlight where `outlineYAt` is 0.1 m lower.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: `car-profile.test.ts` passes and every other test file passes.
        - The User checks by eye: nothing.
        - Not tested: the look of the car; the extents of the built mesh (only the data is tested).
        - _Requirements: 3.1, 3.19_
      - [x] 36.4.9b Baked shading (pure)
        - Files it may touch: `src/view/car-shading.ts` (new), `test/view/car-shading.test.ts` (new).
        - Write first (hand-computed): `shadeFace` for an up-facing, a down-facing and a side-facing face at heights 0, 0.275 and 0.55; the height factor 0.72 at y 0 and 1 at 0.55; `srgbToLinear('#ffffff')` is (1, 1, 1) and `'#000000'` is (0, 0, 0); a flat colour is returned unchanged. State the reading of "base brightness" used (relative luminance of the base in linear space) in the test comment.
        - Then: the functions of R10; the light direction (-0.35, 0.85, 0.40), the shadow and highlight colours come from `car-profile.ts`, so this file has no colour literal.
        - Decisions made while building it: colours are a small `Rgb { r, g, b }` in linear space; `srgbToLinear(hex)` and `linearToSrgb(rgb)` are the standard piecewise curve (exactly 1 at 255, and the straight part below 0.04045); `shadeFace(base, normal, centreHeight)` normalises the normal itself and throws naming a zero or non-finite normal and a non-finite height; `faceColour(base, normal, height, flat)` returns a flat colour (a light) unchanged, which is how a light skips both the shading and the height factor. "Base brightness" is read as the relative luminance of the base in linear space (0.2126 R + 0.7152 G + 0.0722 B), written in the code header and in the test header. The shadow tint and the warm white are `CAR_COLOURS.shadowTint` and `.warmWhite` from `car-profile.ts` (which takes them from `palette.ts`), so `car-shading.ts` has no colour literal; it imports `clamp01` and `smoothstep` from `car-profile.ts`. The hand-worked faces use a white base (brightness 1) and the light and its opposite for t = 1 and t = 0; the up, down and side faces at heights 0, 0.275 and 0.55 are literals worked out to five digits and compared to within 0.002. No Three.js import.
        - Source line it should catch: swap the sign of the light's x, or apply the height factor to a light.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: `car-shading.test.ts` passes and every other test file passes.
        - The User checks by eye: nothing.
        - Not tested: how the shading looks.
        - _Requirements: 3.20_
      - [x] 36.4.9c The car mesh
        - Files it may touch: `src/view/subject-view.ts`, `src/view/palette.ts` (delete `CAR_*` and the car `LEGACY_*` exports).
        - Then: `buildSparkCar()` builds the body and cabin with `ExtrudeGeometry` from the outlines (quarter turn about Y with the outline's z sign flipped, so no triangle winding is reversed), scales x per vertex, adds the small parts, lights and wheels (built once, placed at four positions), concatenates the positions by hand into one non-indexed `BufferGeometry` (no `three/examples` import), computes each triangle's normal and height, colours it with `shadeFace` in linear space and writes one colour per vertex; one `MeshBasicMaterial({ vertexColors: true })`; no scene light; the outer group origin and the lowered inner group as now; `dispose()` releases the car and the road; the header comment "boxes and cylinders only" is replaced. The `carModel: false` option added in 36.4.7b must keep working in the rewrite: when it is false no car mesh is built (the car group is still exposed for the overview's marker), and the option must be kept in the new `createSubjectView`.
        - Decisions made while building it: the mesh code is a new file `src/view/car-mesh.ts` (plus a test file), not inside `subject-view.ts`, so that it can be built and measured in Node: the User asked for hand tests of every pure piece (the box, cylinder and rotation helpers, the triangle and colour arrays, the extents, the volume of each part). It uses Three.js for `ExtrudeGeometry` only, which runs without WebGL. `subject-view.ts` keeps the scene work (the group, the mesh, the material, the road) and builds the car data once and shares the arrays between the main view, the tiles and the strip. The extrusion turns the shape's depth across the car with `(sx, sy, sz) -> (depth / 2 - sz, sy, sx)`, a proper rotation, so the brief's "flip the z sign" is not needed (it is for a rotation by +90 degrees about Y; this one is by -90). The bevel is `EDGE_ROUND_X_M` 0.035 along the width and `EDGE_ROUND_SIDE_M` 0.015 around the outline (the User's decision of 3 December). Each part is a named run of triangles (`parts`) so a test can measure it: signed volume (positive means every face points out), triangle counts, and the flat colour of the lights. A triangle with no area (a collapsed bevel) is left out. The wheels are a 24-sided tyre (tread, with the side wall colour on the two faces), a rim disc, a 12-sided hub and five spoke boxes, built for the four positions; the outer face of the rim is at x 0.88. The spoiler lip is painted in the body colour and the grille and hood line in the trim colour (not given by the brief). Two small additions outside the files named above: `outlineSegmentFrame` is exported from `car-profile.ts` (with a test) and `palette.ts` loses `CAR_BODY`, `CAR_CABIN`, `CAR_WHEEL` and `CAR_FRONT_BAR` (no file imported them; `subject-view.ts` had written the same four values as local `0x` constants, and `palette.test.ts` checked them; both are gone). `CAR_MARKER` and `CAR_MARKER_HEX` stay for the overview's flat marker. `carModel: false` and the exposed `car` group are kept.
        - Three problems found in 9c after its first run (the User's run and an independent run with a Chromium render), fixed in the next session: (1) the lights, grille and hood line were invisible: `plateCentre` sank each plate 12 mm below the PLAIN outline, but the extruded body's real surface is the outline moved out by the 0.015 side bevel, so the 30 mm plates, only 3 mm proud of the outline, were buried 12 mm (confirmed from the data: the tail light's outer face was at z -2.153 and the built body at -2.165). `plateCentre` now measures from the bevelled surface (centre = outline point + (0.015 - 0.012) along the outward normal); the outer face is 3 mm proud of the real surface. The turned-back headlight was also tilted against the sloping nose (it was turned about the vertical axis, which sank its outer end by about 5 mm); it is now turned about the surface normal (`plateAxes`), so the whole plate stays on the surface. New pure pieces with hand-written tests: `outlineOffsetCorners` (the outline moved out with mitred corners), `plateAxes`, `plateCorners`; a test measures from the BUILT body triangles that every outer plate corner is 2 to 6 mm outside the real surface (a ray test). (2) `carExtents` now uses the mitred corners (`outlineOffsetCorners`) and the exact plate corners, so it equals the built mesh: the front reaches 2.16684 (the lower corner of the grille) and the body corner is 2.165132, not the plain 2.165; no slack was needed. (3) `let colour = CAR_COLOURS.trim` in `car-mesh.ts` was typed as the literal; it is `let colour: string`. `npm run build` (Vite) does not type-check, so `npx.cmd tsc --noEmit` must be run too; the editor diagnostics tool had also not shown this error. The test "every number is finite and every colour channel is between 0 and 1" timed out in the User's run (an `expect` for each of about 30 000 numbers); it is now a plain loop with two checks.
        - Source line it should catch: none new; the existing tests and the 36.4.9a and 36.4.9b tests must keep passing.
        - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Expected: every test file passes.
        - The User checks by eye: the car from four sides and the nose against `spark-reference.png` and `spark-nose.png`; every light sits on the body in every view (the first prototype put them in the air); the car stays on the road and fits its box; the shading reads as painted; the main view, tiles, filmstrip and overview all show the new car (the overview shows the flat marker).
        - Not tested: the look from every angle; the extents of the built mesh; WebGL output.
        - _Requirements: 3.1, 3.19, 3.20_
    - [x] 36.4.10 Group 10: the Spark car's wheels roll (added by the User on 3 December 2026, after the Three.js licence notice)
      - Closed on 3 December 2026 at the User's instruction. The paste that came with the instruction was from `apps/skeleton-bench` (30 files, 303 tests passed, build 52 modules, tsc clean), not from Shot Rail, so no Shot Rail output was pasted for this task. The numbers below are from the User's independent run: 58 files, 1021 tests, all passing, build OK with the Three.js notice at the end of the bundle; one tsc error, `subject-view.ts` TS2322 (`Float64Array<ArrayBufferLike>` to `Float64Array<ArrayBuffer>`), fixed by typing `let distances: Float64Array` (see the look-check fixes in `docs/build-notes.md`); in Chromium the wheels turn on both sides, playback is smooth and the overview keeps its flat marker.
      - Follow-up fixes of 3 December 2026 (tsc type, the About wheels line, the right-rail titles, the main view caption, the Status line): complete. Shot Rail run from `apps/shot-rail` by the User: 59 test files, 1048 tests passed; build 81 modules; `tsc --noEmit` clean; an independent run and a Chromium check agree. Details in `docs/build-notes.md`. A ground shadow under the car and larger overview markers were considered and are NOT wanted.
      - Problem: the wheels do not turn when the car moves. `buildSparkCarData` (`car-mesh.ts`) merged the whole car, wheels included, into one mesh, and `subject-view.ts` gives the car only the baked position and heading, so nothing could rotate.
      - Files it may touch: `src/view/car-mesh.ts`, `src/view/subject-view.ts`, a new pure file `src/view/wheel-roll.ts`, `src/view/camera-rig.ts` (one read-only getter, `shotLengthFrames`), their tests in `test/view/`.
      - Write first (hand-worked): `wheelAngleRad(distance, radius)` = distance / radius (0.5 m at radius 0.34 is 1.470588 rad = 84.26 degrees; zero distance is zero; a bad radius or a distance that is not finite throws naming the value); the sign (rolling toward +z turns about +x by a positive angle, checked by hand with the bottom point of the wheel); `cumulativeDistances(positions)` (a straight line 0.5 m apart gives 0, 0.5, 1, ...; a 3-4-5 step is 5; empty, one position, standing still; a position that is not finite throws naming the position and the value); the real table from the rig (the default road lap of 240 frames is 120 m, the distance goes on past the first lap, the mean step is 0.5 m and the speed eases between about 0.25 and 0.75 m a frame); the split wheel geometry (a wheel is tyre 96, rim 96, hub 48 and spokes 60 triangles, built around its own axle so its box is centred on the axle in y and z, the four wheels at x +-0.76, y 0.34, z +-1.3 as before, the rim face at |x| 0.88, every part a closed solid, the left wheel the mirror of the right); the view (four wheel meshes, front and rear of a side sharing one geometry, `rotation.x` = distance up to the frame / 0.34, scrubbing back gives that frame's angle, the table is built once per bake and not per frame, and `carModel: false` has no wheels and still exposes the car group).
      - Then: `buildSparkCarData` builds the body only (12 parts); new `buildSparkWheelData(side)` builds one wheel around its axle (the side only mirrors the outer face, so two geometries serve four wheels); `WHEEL_PLACEMENTS` gives the four places; the shading stays baked in the vertex colours (no scene light), the height taken where the wheel really stands; `subject-view.ts` builds the body mesh and four wheel meshes sharing one material, `showFrame` sets `rotation.x` on the four wheels, and the distance table is built again only when the rig's `bakeCount` changes.
      - Decisions made while building it: (1) The poses of the rig already continue past the first lap: `evaluateSubject` remaps a displayed frame to its place in the lap, so the pose of frame 240 is the pose of frame 0, but the table sums the step from each frame to the next, so the distance keeps growing (240 m at frame 480). Nothing was needed in the rig except one getter. (2) The car's speed is NOT constant in displayed time: the Frame_Remap eases it (speed = average x (1 + 0.5 cos 2 pi u)), so the wheel turns 126 degrees a frame at the start of a lap, 84.26 on average and 42 degrees half way round. The table uses the real poses, so the wheels agree with the car. (3) The baked shading turns with the wheel (it is painted in the colours), so the highlights on the spokes turn with them; the light does not stay fixed. (4) The steps are chords between consecutive poses, a hair shorter than the arc (about 0.01 m in a lap). (5) The table is built from all `shotLengthFrames` poses (up to 600), once per bake and per view (main view, tiles and filmstrip each have their own subject view).
      - Source line it should catch: use the diameter instead of the radius, the wrong sign, forget that the table starts at 0, reset the distance at a lap, or build the table on every frame.
      - Checkpoint: the User runs `npm.cmd test`, then `npm.cmd run build`, then `npx.cmd tsc --noEmit`, one at a time from `apps/shot-rail`, and pastes the outputs. Expected: every test file passes.
      - The User checks by eye: the wheels turn the right way while the car drives (forward), in the main view, the tiles and the filmstrip pictures; scrubbing to a frame shows the same wheel angle every time; the Stage overview still shows its flat marker; whether the wheel spin looks right at 30 fps (it can look slow or backwards, a five-spoke wheel repeats every 72 degrees and the car turns 84 degrees a frame on average).
      - Not tested: the look of the spin in a browser; the shading of the turning spokes; a very fast frame rate.
      - _Requirements: 3.1, 3.19, 3.20, 11.11_
  - [x] 36.5 User checkpoint: view the polished interface
    - Marked complete on 3 December 2026 at the User's instruction. The look checks in this task were made by the User and by independent runs in a browser (Chromium); their results were reported in messages, not as pasted files, and are recorded in `docs/build-notes.md` where they came with a task. Kiro did not see the interface. The README and About text check (51.2) was done in the `repo-docs` spec (task 2 there).
    - The User views the final interface in a browser at 1366 x 640 and at 1280 x 640 and compares it with `restyle/L1-H.png`, `L1-H-move.png`, `L1-H-1280.png`, `spark-reference.png` and `spark-nose.png`. Kiro gives the two commands, one at a time, from `apps/shot-rail`: `npm.cmd test`, then `npm.cmd run build`, and reports the counts from the pasted output only.
    - The User checks the items that design.md says cannot be measured by a test: the left rail height at 1366 x 640 and at 1280 x 640 (about 4 px spare by arithmetic, no scroll in the rail); whether the Thirds and Safe area row fits with its key chips; the car from four sides and the nose, with every light on the body; the Motion check popover and the Filmstrip hover guide positions; the focus ring on every control, including the new ones (Tab through the whole page, and the About dialog); no page scroll at either size; the First-time hint strip; reduced motion still jumps.
    - Also do the About text and README check named in 51.2 (the car is drawn in code with baked shading and no lighting), and check that the README and the About text say the app is made for desktop browsers, in a window of 1280 x 640 or larger, and that phones and tablets are not a target (Requirements 17.11, 17.19). Check the small-window notice (36.4.2c) once more at the final look.
    - Kiro states what was not tested: the look in a real browser, the WebGL output, the PNG download, the feel of the controls, screen-reader output, and windows below 1280 x 640.
    - _Requirements: 3.19, 3.20, 17.1 to 17.19, 18.1, 18.2, 19.3, 25.1, 25.2_

- [ ] 37. Controls and keyboard wiring
  - [x] 37.1 Implement `src/view/controls.ts`
    - Mode tabs (Angle, Move), camera list (up to 6), bearing, height, horizontal distance, lens presets, a lens slider from 24 to 85 mm and a 'Custom' entry in the lens menu, Shot_Type, Shot_Length. Each control has a visible text label, a tooltip and its key shown beside it (Requirement 18.2 now says: where there is room; otherwise in the tooltip and the Hint line; the restyle in 36.4.3 applies it). A non-drag alternative for every drag action (typed number fields and keys). Shot_Length refuses 59 or 601 with the message from Task 19. Changing any setting marks the rig dirty and never starts playback.
    - _Requirements: 7.2, 7.3, 7.12, 8.1, 8.8, 8.9, 8.12, 8.15, 17.3, 18.1, 18.2, 19.7_
  - [x] 37.1a Camera views in Move mode
    - In Move mode hide the Coverage_Grid tile pictures and show 'Camera views are shown in Angle mode (key A).'; in Angle mode show them again and redraw at once. Use the single mode-change path, so the buttons and the A and M keys behave the same.
    - _Requirements: 7.1_
  - [ ]* 37.1b REMOVED Remember a camera's rail shot
    - Removed on 28 November 2026 by the User. A camera that is no longer the Main_Camera stays an orbit camera. Not to be built.
  - [x] 37.1c Controls by mode
    - In Angle mode show the camera list with Add camera, the placement fields (bearing, height and Horizontal_Distance) and the lens controls, and hide the Shot_Type and Shot_Length controls. In Move mode do the reverse and show the line 'Main camera: <id>'. Hide with the `hidden` attribute, keep the DOM, update rows in place, and move focus to the active mode button if the focused control is hidden. Use the single mode-change path. A pure `isPanelVisible` in `src/view/mode-panels-rules.ts` decides which panel shows in which mode, with a table test. Keys for a hidden control still work and the status line states the new value.
    - _Requirements: 7.13, 7.14, 8.16_
  - [x] 37.2 Wire the keys in `src/view/keyboard.ts`
    - Attach one `keydown` handler that calls `actionForKey` and dispatches the action. Show the key beside each control (where there is room, Requirement 18.2; icon-only controls give it in their name, tooltip and the Hint line, Requirement 18.1).
    - _Requirements: 11.12, 18.2_
  - [x] 37.3 User checkpoint: try the controls
    - The User tries the controls and the keys in a browser in their own way and reports problems. Check typed values work as an alternative to dragging. Kiro states what was not tested.
    - _Requirements: 7.12, 18.2, 19.7, 25.1, 25.2_

- [x] 38. Readout
  - [x] 38.1 Implement `src/view/readout.ts`
    - Angle_Label, Framing_Label, horizontal and vertical field of view, Straight_Line_Distance (read-only), each with a text label. Each threshold is shown next to its label and described as this app's own cut-offs (wording and hover lines from src/logic/term-text.ts); the restyle (36.4.6c) keeps each threshold in the label's tooltip and moves the "commonly said" notes, their sources and the cut-off sentence to the About_Panel, so the Readout has four rows and no "More" section (Requirements 5.6, 5.8, 6.5, 17.18, 21.9). The angle effect notes, if any, are marked "commonly said" and each has its source in `docs/sources.md`; with no source found, no note is shown. Elevation uses the true subject position.
    - _Requirements: 5.6, 5.7, 5.8, 6.5, 7.3, 7.4 (the Angle_Label and Framing_Label in the Readout for the Main_Camera), 17.4, 17.17, 17.18_
  - [x] 38.2 User checkpoint: view the readout and approve any angle notes
    - The User views the readout in a browser in their own way and approves every "commonly said" note and its source before it is kept. Kiro states what was not tested.
    - _Requirements: 5.8, 24.4, 25.1_

- [x] 39. Motion check list
  - [x] 39.1 Implement `src/logic/motion-check-model.ts` (pure) and `src/view/motion-check.ts`
    - Pure model: findings to rows (wording, one-line explanation, text severity label, frame); activating a row returns that frame; empty list and error states give their messages. The view lists the rows as buttons that work with Enter and Space, uses the warning colour (pink-red; first built as an amber accent) for warnings together with the text label, and moves the Timeline to the frame. The restyle (36.4.6b) moves the list into a popover opened by the Motion_Check_Button in the Status_Block.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8_
  - [x] 39.2 Write the motion check model tests
    - Two findings at frames 10 and 200 give two rows with the right words and the label "Warning" or "Note"; activating row 2 returns 200; an empty list gives the no-problems row; an error gives a row with "what failed" and "what to do".
    - Source line it should catch: return the row index instead of the finding frame, or omit the text severity label.
    - _Requirements: 9.2, 9.3, 9.5, 9.7, 9.8_
  - [x] 39.3 User checkpoint: try the Motion_Check
    - The User tries the list, activates a finding with the mouse and the keyboard, and checks the empty state. Kiro states what was not tested.
    - _Requirements: 9.3, 9.4, 25.1, 25.2_

- [x] 40. Sample shots loading
  - [x] 40.1 Implement loading in `src/view/samples-menu.ts`
    - The first sample loads at start, paused at frame 0. Selecting a sample replaces the current shot within one frame update and leaves the Timeline paused.
    - _Requirements: 10.1, 10.2, 10.3, 10.6, 11.13_
  - [x] 40.2 Write the loading tests
    - Start state: first sample loaded, `playing` false, frame 0. Loading each of the three samples leaves `playing` false and frame 0, even when the state was playing at frame 100 before the load (that case is forced). The settings after load equal the hand-written sample values.
    - Source line it should catch: keep the old frame number on load, or start playing after load.
    - _Requirements: 10.1, 10.3, 10.6, 11.14_
  - [x] 40.3 User checkpoint: first-use check
    - The User opens the app and checks that a visible result appears within about ten seconds and that the three samples load. Kiro states what was not tested.
    - _Requirements: 10.4, 25.1, 25.2_

- [x] 41. First-time hints
  - [x] 41.1 Implement `src/view/hints.ts`
    - One-line hint the first time Angle mode and Move mode open. Dismissing stores `hintSeenAngle` or `hintSeenMove` through `storage.ts`. After the restyle the hint is a one-line strip over the bottom of the main view (design R2, "Choices that go beyond the brief"), not a banner in the page flow.
    - _Requirements: 18.3, 18.4, 20.1_
  - [x] 41.2 Write the hint tests
    - With a mock storage: first open shows the hint; after dismiss, the flag is stored and the second open shows none; a storage that throws still shows the hint the first time and does not block use.
    - Source line it should catch: store the flag under the wrong key, or never store it.
    - _Requirements: 18.3, 18.4, 20.3_
  - [x] 41.3 Hint wording for the real modes
    - Set ANGLE_HINT_TEXT and MOVE_HINT_TEXT to the wording in Requirement 18.3's update (28 November 2026) and update the two literals in hints-rules.test.ts.
    - _Requirements: 18.3_

- [x] 42. About_Panel
  - [x] 42.1 Implement `src/view/about-panel.ts`
    - Reachable from the main screen. Text states: the subject is a stand-in drawn from shapes and there is no lighting, exposure or depth-of-field simulation; angles are measured from the world axes, not from the car's heading; PathKit allows one path per scene, so subject and cameras are baked in separate scenes (and the Main_Camera has its own scene if S6 required it, per the recorded outcome); the lens maths assumes a 36 mm sensor; the app is rough planning, not a prediction of real footage; rail cameras (push-in and crane) move along a fixed rail, do not follow the car and only aim at it.
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.7, 21.8_
  - [x] 42.2 Write the About_Panel text tests
    - The text exported from the module contains each of the six statements (checked by a hand-written key phrase per statement, including "fixed rail" and "do not follow").
    - Source line it should catch: delete the rail-camera sentence.
    - _Requirements: 21.1 to 21.5, 21.8_
  - [x] 42.3 User checkpoint: approve the About text
    - The User reads the text and approves it before it ships.
    - _Requirements: 21.5, 25.1_

- [x] 43. Checkpoint: P1 complete
  - Ensure all tests pass, ask the user if questions arise. The User runs `npm.cmd test` and pastes the output. Kiro reports the counts.

### Phase P2: Extra features (regular tasks, after the P1 checkpoint)

- [x] 44. Shot_Strip
  - [x] 44.1 Implement the picker in `src/logic/strip-frames.ts` (pure)
    - `stripFrames(shotLength)`: six whole frame numbers from 0 to `shotLength - 1`, increasing, spread evenly, distinct for every length 60 to 600.
    - _Requirements: 12.2, 12.6_
  - [x] 44.2 Write the picker tests
    - For every length 60 to 600: six values, whole, strictly increasing, first 0, last `length - 1`. Hand-written: length 60 gives 0, 12, 24, 35, 47, 59; length 240 gives 0, 48, 96, 143, 191, 239.
    - Source line it should catch: use `round(k * length / 5)` so the last value is the shot length (out of range).
    - _Requirements: 12.2, 12.6_
  - [x] 44.3 Implement the strip view in `src/view/shot-strip.ts`
    - Six pictures from the shared auxiliary renderer into per-picture 2D canvases, each labelled with its frame number; activating one moves the Timeline there; redraws when the shot changes. (Requirement 12.7 now places these six pictures inside the Timeline as its Filmstrip, each with a frame-number chip, sharing the Timeline's scrub control; task 36.4.5c re-houses this view there.)
    - The pure label text is in `src/view/shot-strip-rules.ts`, with its tests in `test/view/shot-strip-rules.test.ts`.
    - _Requirements: 12.1, 12.3, 12.4, 12.5, 12.7_
  - [x] 44.4 User checkpoint: view the Shot_Strip
    - The User views the strip in a browser in their own way. Kiro states what was not tested.
    - _Requirements: 12.1, 12.4, 25.1, 25.2_

- [x] 45. Capture
  - [x] 45.1 Implement `src/view/capture.ts` and `src/logic/capture-name.ts`
    - Pure file name from the shot name and frame (for example `shot-orbit-around-the-car-frame-0120.png`, characters other than letters, digits and hyphens replaced). The view uses the canvas `toBlob` and a plain download link, no library and no network request. A failure shows a message that says what failed and what to do next.
    - An edited shot is named custom-shot-<time of last edit>; a loaded sample is named after the sample.
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_
  - [x] 45.2 Write the file name tests
    - "Orbit around the car", frame 120 gives `shot-orbit-around-the-car-frame-0120.png`; frame 0 gives `...-frame-0000.png`; a name with `/`, `:` and spaces gives only allowed characters; an empty name gives `shot-frame-0120.png`.
    - Source line it should catch: remove the character replacement.
    - _Requirements: 13.3_
  - [x] 45.3 User checkpoint: try Capture
    - The User captures a frame in a browser in their own way and checks the file name and the picture. Kiro states that the PNG download was not tested.
    - _Requirements: 13.1, 13.4, 25.1, 25.2_

- [ ] 46. DROPPED Walking figure stand-in
  - Dropped on 28 November 2026: the car is the only Subject. Not to be built.
  - [ ]* 46.1 User checkpoint: approve the figure size
    - The design gives no figure dimensions. Kiro proposes half-extents and a centre height (for example 0.25 / 0.9 / 0.2 and 0.9 m) and a Road speed; the User approves or changes them before they are written in `constants.ts`.
    - _Requirements: 14.1, 14.3_
  - [ ]* 46.2 Implement the figure
    - Drawn from capsules, with the text "stand-in" next to it in the interface. A `subjectKind` switch between car and figure. No walking animation. Axes declared on the entity. Switching Subject re-bakes the subject and the cameras and leaves the Timeline paused.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 3.16_
  - [ ]* 46.3 Write the Subject switch tests
    - Switching car to figure and back marks the rig dirty, rebakes the subject, and leaves `playing` false and the frame unchanged (forced from a playing state at frame 100). The figure entity declares its own forward and up axes on different axes.
    - Source line it should catch: start playing after the switch, or hard-code the car's axes for the figure.
    - _Requirements: 14.5, 11.14, 3.16_
  - [ ]* 46.4 User checkpoint: view the figure
    - The User views the figure in a browser in their own way. Kiro states what was not tested.
    - _Requirements: 14.1, 14.2, 25.1, 25.2_

### Phase 4: Design pass (about a third of the work)

- [x] 47. Palette and contrast
  - [x] 47.1 Define the palette in `src/view/palette.ts`
    - Dark colours as named pairs (text, background) for every text use, with one orange accent and a pink-red reserved for warnings (first built as a "previz desk" look with an amber accent; the restyle in 36.4.1 replaces the values and adds the non-text pairs). The CSS reads the same values.
    - _Requirements: 17.6, 17.12, 17.13, 19.1_
  - [x] 47.2 Write the palette contrast test
    - Every declared text and background pair has a ratio of at least `CONTRAST_MIN_RATIO` (4.5). The warning colour on its background is included. The non-text pairs are checked against `NON_TEXT_CONTRAST_MIN` (3), as Requirement 19.2 now states. The test names the pair on failure.
    - Source line it should catch: lighten a background colour so one pair falls below 4.5.
    - _Requirements: 17.13, 19.1, 19.2 (design Property 14)_

- [x] 48. Focus rings and colour-free meaning
  - [x] 48.1 Add focus rings and text labels
    - A visible focus ring on every focusable control. Severity, mode and selection are shown with text or shape as well as colour.
    - _Requirements: 19.3, 19.4, 9.5_
  - [x] 48.2 Write the stylesheet check
    - The test reads `index.html` (the <style> block) and `src/view/*.ts` as text. It checks: index.html has a :focus-visible rule whose outline is at least 2px solid var(--focus); no `outline: none`, `outline: 0` or `outline-style: none` without a replacement in index.html or any view file; no `overflow: hidden` in index.html or any view file (the About dialog's overflow-y: auto is allowed); severity wording: the real function in src/logic/findings.ts gives 'Warning' and 'Note', and motion-check.ts puts the severity label in textContent, so severity is shown as text and not only as colour.
    - Source line it should catch: delete the `:focus-visible` rule; add `outline: none` to a view file.
    - _Requirements: 19.3, 19.4_
  - [x] 48.3 User checkpoint: keyboard-only walkthrough
    - The User does a keyboard-only walkthrough and reports any control without a visible focus ring. Kiro states what was not tested.
    - _Requirements: 19.3, 18.2, 25.1_

- [x] 49. Reduced motion
  - [x] 49.1 Implement `src/logic/motion-preference.ts` and wire it
    - Pure `transitionMs(base, reduced)` gives 0 when reduced. Interface transitions (mode switch, panel open and close) use it, and the CSS has a `prefers-reduced-motion: reduce` rule. The Frame_Remap and playback speed do not read it.
    - _Requirements: 19.5, 19.6, 3.4_
  - [x] 49.2 Write the reduced-motion tests
    - `transitionMs(200, true)` is 0 and `transitionMs(200, false)` is 200. The remap table of Task 5 gives the same values whether reduced is true or false (the remap function takes no such argument).
    - Source line it should catch: make `transitionMs` ignore `reduced`.
    - _Requirements: 19.5, 19.6_
  - [x] 49.3 User checkpoint: try reduced motion
    - The User turns on the system reduced-motion setting and checks that interface changes jump while the car's speed pattern stays the same. Kiro states what was not tested.
    - _Requirements: 19.5, 19.6, 25.1_

- [ ] 50. REPLACED Visual polish rounds
  - Replaced on 29 November 2026 by the User: the interface polish is done as a design pass with the Reviewer, after task 36.3. Kiro builds each agreed change from a spec task (36.4). No screenshot rounds with Kiro. Superseded: 36.4 now holds the nine change groups (36.4.1 to 36.4.9) and 36.5 is the final look check; do not build 50.1 to 50.3.
  - [ ]* 50.1 REPLACED User checkpoint: screenshots, round 1
    - The User sends screenshots of Angle mode and Move mode. Kiro lists what to improve.
    - _Requirements: 17.6, 25.2_
  - [ ]* 50.2 REPLACED Apply round 1 changes
    - Change the stylesheet and layout only. Do not change logic.
    - _Requirements: 17.6, 17.9_
  - [ ]* 50.3 REPLACED User checkpoint: screenshots, round 2
    - The User sends new screenshots and approves or asks for another round. Kiro states what was not tested.
    - _Requirements: 17.6, 25.1, 25.2_

### Phase 5: Manual and final

- [x] 51. README
  - [x] 51.1 Write `apps/shot-rail/README.md` (the only existing file that changes)
    - Describe the app, repeat the same honest limits as the About_Panel, list every stored key (`shot-rail:hintSeenAngle`, `shot-rail:hintSeenMove`, `shot-rail:thirdsGuideOn`, `shot-rail:safeAreaGuideOn`), and say that "Shot Rail" is a working name that is not trademark-checked.
    - _Requirements: 2.10, 20.4, 21.6, 24.3_
  - [x] 51.2 User checkpoint: read the README
    - The User reads and approves the README.
    - After the restyle (36.4.9c) check that the About text and the README still say the car is a stand-in drawn in code, that its shading is painted in (baked into the car's colours) and that there is no lighting in the scene (Requirements 3.1, 3.20, 21.1). Name the new colours (orange accent, pink-red warning) only if the About text or the README already mentions colours. The About wording stays as approved in 42.3 unless the User agrees a change.
    - _Requirements: 21.6, 24.3_

- [x] 52. Sources and build notes
  - [x] 52.1 Complete `docs/sources.md` and `docs/build-notes.md`
    - Every "commonly said" note has its source (claim, source, date checked). The build notes have an entry per task, the S1 deviation, the S5 time and the S6 outcome.
    - _Requirements: 5.8, 22.11, 24.1, 24.2, 24.4_

- [x] 53. Final check and report
  - [x] 53.1 Open every `.ts` file and check imports
    - Open every `.ts` file in `apps/shot-rail` and check that each relative import ends in `.js`; list the files checked. Confirm nothing outside the allowed files changed (nothing under `packages/pathkit`, no other `package.json`, no guard file; of the files that existed before this spec began, only `apps/shot-rail/README.md` changed; files this spec created may change, Requirements 1.6 and 1.7).
    - _Requirements: 1.2, 1.5, 1.6, 1.7, 1.8_
  - [x] 53.2 User checkpoint: final run and report
    - The User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. Kiro reports counts only from that output.
    - The final report states plainly what was not tested (how the app looks, the WebGL output, the real browser, the PNG download, the feel of the controls, the dev server and `fs.allow`), which items the User checked, and the recorded bake time. The Reviewer renders screenshots in a clean copy. Deploy is out of scope.
    - _Requirements: 1.10, 25.1, 25.2, 25.3, 25.4, 25.5_

### P3 (optional, blocked until the User says "go")

- [ ] 54. DROPPED Abstract subject (blocked until the User says "go"; all sub-tasks optional)
  - Dropped on 28 November 2026: the car is the only Subject. Not to be built.
  - [ ]* 54.1 Implement the abstract subject
    - A glowing ball or a paper plane, selectable like the other subjects, with axes declared on the entity.
    - _Requirements: 15.1, 15.2_
  - [ ]* 54.2 Write the abstract subject tests
    - Selecting it re-bakes and leaves the Timeline paused (forced from a playing state).
    - Source line it should catch: start playing after the switch.
    - _Requirements: 15.2, 11.14_

- [ ] 55. Compare two takes (blocked until the User says "go"; all sub-tasks optional)
  - [ ]* 55.1 Implement compare
    - Two takes of the same shot side by side, one shared frame number, the Motion_Check of each take.
    - _Requirements: 16.1, 16.2, 16.3_
  - [ ]* 55.2 Write the compare tests
    - Moving the Timeline gives the same frame number for both takes; each take has its own findings list.
    - Source line it should catch: keep a separate frame number per take.
    - _Requirements: 16.2, 16.3_

### Sample menu prompt (added after the P3 section; not optional)

- [x] 56. Ask before a sample replaces several cameras
  - Rule for every sub-task: change only `apps/shot-rail`, its README and docs, and this spec. Do not touch `packages/pathkit`, `apps/skeleton-bench`, `deploy/`, `.github/` or `scripts/`.
  - [x] 56.1 Write the tests first
    - In `test/view/samples-menu-rules.test.ts` (hand-written literals): `sampleNeedsConfirm(1)` is false, `(2)` and `(6)` are true; `sampleConfirmText(3, 'NAME')` is `Replace your 3 cameras with the sample "NAME"?`, also for 2 and 6 cameras; `sampleKeptMessage(3)` is `Kept your 3 cameras.`; `SAMPLE_REPLACE_LABEL` is `Replace` and `SAMPLE_KEEP_LABEL` is `Keep mine`. Keep the file's "Source line it should catch" comment style. An existing test changes only if the label wording it checks changed (none is expected to).
    - Source line it should catch: change `> 1` to `>= 1` in `sampleNeedsConfirm`, or drop the closing question mark from the confirm text.
    - _Requirements: 10.8, 10.10, 10.11_
  - [x] 56.2 Implement the prompt
    - `src/view/samples-menu-rules.ts`: the three functions and two constants. `src/view/samples-menu.ts`: the new label, the options `getCameraCount` and `onKeep`, and the prompt (design "Sample prompt"). `src/main.ts`: pass `getCameraCount` and `onKeep` (writes `sampleKeptMessage(count)` to the Status line). `index.html`: only the CSS the prompt needs, with existing variables and no new hex colour. Update README text that describes the sample menu if it is now untrue. Add an entry to `docs/build-notes.md`.
    - _Requirements: 10.7 to 10.13_
  - [x] 56.3 User checkpoint: run the tests and try the prompt (closed at the User's instruction; tests and build passed, the browser check was not reported to Kiro)
    - The User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. The User checks by eye: one camera loads a sample at once; with two or more cameras the prompt shows under the menu with focus on "Keep mine"; Replace loads; Keep mine and Escape change nothing and the Status line says "Kept your N cameras."; picking another sample while the prompt is open changes the question; the label fits one line.
    - Not tested: the prompt itself (DOM, needs a browser), the focus movement, the screen-reader announcement, the look.
    - _Requirements: 10.7 to 10.13_

### Guide check mark (added after task 56; not optional)

- [x] 57. Draw the check mark of Thirds and Safe area only when the box is ticked
  - This reverses part of 36.4.3c on purpose. 36.4.3c drew the check mark in both states (stroke 2.4 on, 1.75 off), so an unticked box looked ticked and on and off differed only by the orange fill and glow. A state must not depend on colour alone (Requirements 17.15 and 19.4). The unticked box is now an empty rounded square with the control fill and the strong border.
  - Rule for every sub-task: change only `apps/shot-rail` and this spec. Do not touch `packages/pathkit`, `apps/skeleton-bench`, `deploy/`, `.github/` or `scripts/`. No colour or hex value changes (`palette.test.ts` checks them).
  - [x] 57.1 Write the test first
    - Files it may touch: new `test/view/guide-check-mark.test.ts`. It reads the `<style>` text of `index.html` (the same `?raw` import as `focus-ring.test.ts`) and checks: (a) a rule with the selector `.check-box input:not(:checked) + svg` sets `opacity: 0` or `visibility: hidden`; (b) the rule `.check-box input:checked + svg` is still there and does not hide the icon; (c) the rule `.check-box svg` still has `pointer-events: none`. Two small tests check the rule finder itself.
    - Source line it should catch: delete the hide rule, or change its selector to `:checked` (test a fails).
    - _Requirements: 17.15, 19.4_
  - [x] 57.2 Implement it
    - Files it may touch: `index.html` only (the rule `.check-box input:not(:checked) + svg { opacity: 0; }` next to the other `.check-box` rules, and the comment above `#guides`). `guides-view.ts` is not changed.
    - _Requirements: 17.15, 19.4_
  - [x] 57.3 User checkpoint: run the tests and look at the boxes
    - The User runs `npm.cmd test`, then `npm.cmd run build`, one at a time from `apps/shot-rail`, and pastes both outputs. The User checks by eye: an unticked Thirds or Safe area box is an empty rounded square with a border and no check mark; a ticked box has the orange fill and the dark check mark; the T and G keys and a click still toggle them; the focus ring still shows.
    - Not tested: how the boxes look in a browser.
    - _Requirements: 17.15, 19.4_

### Placement sliders (added after task 57; not optional)

- [x] 58. Placement sliders (Bearing, Height, Distance)
  - Replaces the three number boxes with sliders in one 32 px row each (label, slider, value text). The Frames field is unchanged. Rule for every sub-task: change only apps/shot-rail, docs/user-guide.md and this spec. No colour or hex value changes.
  - [x] 58.1 Write the tests first
    - Files it may touch: `test/view/controls-rules.test.ts` (new describe blocks only; do not edit existing tests). Hand-written expected values, listed in the author's prompt.
    - Source line it should catch: for each test, name the line that breaks it.
    - _Requirements: 7.2, 18.2_
  - [x] 58.2 Implement the pure rules
    - Files it may touch: `src/view/controls-rules.ts` only.
    - _Requirements: 7.2_
  - [x] 58.3 Implement the sliders and the style
    - Files it may touch: `src/view/controls.ts` and `index.html` (new rules only).
    - _Requirements: 7.2, 18.2, 19.3_
  - [x] 58.4 Update the documents
    - Files it may touch: `docs/user-guide.md` (two lines), `apps/shot-rail/docs/build-notes.md` (one new entry in the existing format).
  - [x] 58.5 User checkpoint: run the tests and try the sliders
    - The User runs `npm.cmd test`, then `npx.cmd tsc --noEmit`, then `npm.cmd run build`, one at a time from `apps\shot-rail`, and pastes the three outputs. The User tabs to each slider, moves it with the mouse and with all four arrow keys, and reports.
    - Not tested: how the rows look in a browser, and how fast the 3D view follows a drag.

### Stage colours (added after task 58; not optional)

- [x] 59. Blue stage and slate road
  - Gives the 3D stage its own colours so the road can be told apart from the floor (road against stage 2.33 to 1, was 1.32). Rule for every sub-task: change only apps/shot-rail, .kiro/specs/shot-rail/restyle-brief.md and this spec. No view file changes.
  - [x] 59.1 Write the tests first
    - Files it may touch: `test/view/palette.test.ts` and `test/view/car-profile.test.ts` (details in the author's prompt).
    - Source line it should catch: for each test, name the line that breaks it.
    - _Requirements: 17.13, 19.1_
  - [x] 59.2 Change the five constants
    - Files it may touch: `src/view/palette.ts` only.
    - _Requirements: 17.13_
  - [x] 59.3 Update the notes
    - Files it may touch: `apps/shot-rail/docs/build-notes.md` (one new entry in the existing format), `docs/user-guide.md` only if it describes the stage or road colour (say in the report whether it did).
  - [x] 59.4 User checkpoint: run the tests and look at the stage
    - The User runs `npm.cmd test`, then `npx.cmd tsc --noEmit`, then `npm.cmd run build`, one at a time from `apps\shot-rail`, and pastes the three outputs. The User looks at: the main view, a camera tile, a timeline thumbnail, the coverage grid and the Stage Overview, and checks the road is clearly separate from the floor and the orange car is clear.
    - Not tested: how the colours look in a browser.

### Slider value text (added after task 59; not optional)

- [x] 60. Keep the slider value text on one line
  - A negative height ("-0.3 m") wrapped onto two lines in the 46 px value box and made the row taller than 32 px. The value box becomes 54 px wide and never wraps. Rule for every sub-task: change only `apps/shot-rail` and this spec. No colour changes.
  - [x] 60.1 Write the test first
    - Files it may touch: `test/view/controls-rules.test.ts` (one new `describe` block at the end; do not edit existing tests).
    - Source line it should catch: delete `white-space: nowrap;` from the `.placement-value` rule, or set its `flex` back to `0 0 46px`.
    - _Requirements: 7.2, 19.3_
  - [x] 60.2 Change the style
    - Files it may touch: `index.html` (the `.placement-row .placement-value` rule only).
    - _Requirements: 7.2, 19.3_
  - [x] 60.3 Update the notes
    - Files it may touch: `apps/shot-rail/docs/build-notes.md` (one new entry at the top, in the existing format).
  - [x] 60.4 User checkpoint: run the tests and look at the Height row
    - The User runs `npm.cmd test`, then `npx.cmd tsc --noEmit`, then `npm.cmd run build`, one at a time from `apps\shot-rail`, and pastes the three outputs. The User loads the sample "Push-in from a low camera" and checks that "-0.3 m" is on one line and the three rows are the same height as before.
    - Not tested: how the rows look in a browser.

## Notes

- Tasks marked `*` are optional (P3) and blocked until the User says "go".
- Each task references the requirement numbers it covers and, for tests, the design Property number.
- Checkpoints ensure the User sees passing output before the next phase starts.
- Deploy is out of scope.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["3.1"] },
    { "id": 4, "tasks": ["4.1"] },
    { "id": 5, "tasks": ["4.2"] },
    { "id": 6, "tasks": ["5.1"] },
    { "id": 7, "tasks": ["5.2"] },
    { "id": 8, "tasks": ["6.1"] },
    { "id": 9, "tasks": ["6.2"] },
    { "id": 10, "tasks": ["6.3"] },
    { "id": 11, "tasks": ["7.1"] },
    { "id": 12, "tasks": ["8.1"] },
    { "id": 13, "tasks": ["9.1"] },
    { "id": 14, "tasks": ["10.1"] },
    { "id": 15, "tasks": ["10.2"] },
    { "id": 16, "tasks": ["11.1"] },
    { "id": 17, "tasks": ["11.2"] },
    { "id": 18, "tasks": ["12.1"] },
    { "id": 19, "tasks": ["14.1"] },
    { "id": 20, "tasks": ["14.2"] },
    { "id": 21, "tasks": ["15.1"] },
    { "id": 22, "tasks": ["15.2"] },
    { "id": 23, "tasks": ["16.1"] },
    { "id": 24, "tasks": ["16.2"] },
    { "id": 25, "tasks": ["17.1"] },
    { "id": 26, "tasks": ["17.2"] },
    { "id": 27, "tasks": ["18.1"] },
    { "id": 28, "tasks": ["18.2"] },
    { "id": 29, "tasks": ["19.1"] },
    { "id": 30, "tasks": ["19.2"] },
    { "id": 31, "tasks": ["20.1"] },
    { "id": 32, "tasks": ["20.2"] },
    { "id": 33, "tasks": ["21.1"] },
    { "id": 34, "tasks": ["21.2"] },
    { "id": 35, "tasks": ["22.1"] },
    { "id": 36, "tasks": ["22.2"] },
    { "id": 37, "tasks": ["23.1"] },
    { "id": 38, "tasks": ["23.2"] },
    { "id": 39, "tasks": ["24.1"] },
    { "id": 40, "tasks": ["24.2"] },
    { "id": 41, "tasks": ["25.1"] },
    { "id": 42, "tasks": ["25.2"] },
    { "id": 43, "tasks": ["26.1"] },
    { "id": 44, "tasks": ["28.1"] },
    { "id": 45, "tasks": ["28.2"] },
    { "id": 46, "tasks": ["29.1"] },
    { "id": 47, "tasks": ["29.2"] },
    { "id": 48, "tasks": ["29.3"] },
    { "id": 49, "tasks": ["29.4"] },
    { "id": 50, "tasks": ["29.5"] },
    { "id": 51, "tasks": ["29.6"] },
    { "id": 52, "tasks": ["30.1"] },
    { "id": 53, "tasks": ["30.2"] },
    { "id": 54, "tasks": ["31.1"] },
    { "id": 55, "tasks": ["31.2"] },
    { "id": 56, "tasks": ["32.1"] },
    { "id": 57, "tasks": ["32.2"] },
    { "id": 58, "tasks": ["32.3"] },
    { "id": 59, "tasks": ["32.4"] },
    { "id": 60, "tasks": ["33.1"] },
    { "id": 61, "tasks": ["33.2"] },
    { "id": 62, "tasks": ["34.1"] },
    { "id": 63, "tasks": ["34.2"] },
    { "id": 64, "tasks": ["35.1"] },
    { "id": 65, "tasks": ["35.2"] },
    { "id": 66, "tasks": ["36.1"] },
    { "id": 67, "tasks": ["36.2"] },
    { "id": 68, "tasks": ["37.1"] },
    { "id": 69, "tasks": ["37.2"] },
    { "id": 70, "tasks": ["37.3"] },
    { "id": 71, "tasks": ["38.1"] },
    { "id": 72, "tasks": ["38.2"] },
    { "id": 73, "tasks": ["39.1"] },
    { "id": 74, "tasks": ["39.2"] },
    { "id": 75, "tasks": ["39.3"] },
    { "id": 76, "tasks": ["40.1"] },
    { "id": 77, "tasks": ["40.2"] },
    { "id": 78, "tasks": ["40.3"] },
    { "id": 79, "tasks": ["41.1"] },
    { "id": 80, "tasks": ["41.2"] },
    { "id": 81, "tasks": ["42.1"] },
    { "id": 82, "tasks": ["42.2"] },
    { "id": 83, "tasks": ["42.3"] },
    { "id": 84, "tasks": ["44.1"] },
    { "id": 85, "tasks": ["44.2"] },
    { "id": 86, "tasks": ["44.3"] },
    { "id": 87, "tasks": ["44.4"] },
    { "id": 88, "tasks": ["45.1"] },
    { "id": 89, "tasks": ["45.2"] },
    { "id": 90, "tasks": ["45.3"] },
    { "id": 91, "tasks": ["46.1"] },
    { "id": 92, "tasks": ["46.2"] },
    { "id": 93, "tasks": ["46.3"] },
    { "id": 94, "tasks": ["46.4"] },
    { "id": 95, "tasks": ["47.1"] },
    { "id": 96, "tasks": ["47.2"] },
    { "id": 97, "tasks": ["48.1"] },
    { "id": 98, "tasks": ["48.2"] },
    { "id": 99, "tasks": ["48.3"] },
    { "id": 100, "tasks": ["49.1"] },
    { "id": 101, "tasks": ["49.2"] },
    { "id": 102, "tasks": ["49.3"] },
    { "id": 103, "tasks": ["50.1"] },
    { "id": 104, "tasks": ["50.2"] },
    { "id": 105, "tasks": ["50.3"] },
    { "id": 106, "tasks": ["51.1"] },
    { "id": 107, "tasks": ["51.2"] },
    { "id": 108, "tasks": ["52.1"] },
    { "id": 109, "tasks": ["53.1"] },
    { "id": 110, "tasks": ["53.2"] },
    { "id": 111, "tasks": ["36.4.1"] },
    { "id": 112, "tasks": ["36.4.2a"] },
    { "id": 113, "tasks": ["36.4.2b"] },
    { "id": 114, "tasks": ["36.4.2c"] },
    { "id": 115, "tasks": ["36.4.3a"] },
    { "id": 116, "tasks": ["36.4.3b"] },
    { "id": 117, "tasks": ["36.4.3c"] },
    { "id": 118, "tasks": ["36.4.4"] },
    { "id": 119, "tasks": ["36.4.5a"] },
    { "id": 120, "tasks": ["36.4.5b"] },
    { "id": 121, "tasks": ["36.4.5c"] },
    { "id": 122, "tasks": ["36.4.6a"] },
    { "id": 123, "tasks": ["36.4.6b"] },
    { "id": 124, "tasks": ["36.4.6c"] },
    { "id": 125, "tasks": ["36.4.7a"] },
    { "id": 126, "tasks": ["36.4.7b"] },
    { "id": 127, "tasks": ["36.4.8"] },
    { "id": 128, "tasks": ["36.4.9a"] },
    { "id": 129, "tasks": ["36.4.9b"] },
    { "id": 130, "tasks": ["36.4.9c"] },
    { "id": 131, "tasks": ["36.5"] },
    { "id": 132, "tasks": ["54.1"] },
    { "id": 133, "tasks": ["54.2"] },
    { "id": 134, "tasks": ["55.1"] },
    { "id": 135, "tasks": ["55.2"] },
    { "id": 136, "tasks": ["56.1"] },
    { "id": 137, "tasks": ["56.2"] },
    { "id": 138, "tasks": ["56.3"] }
  ]
}
```
