# Design Document: Shot Rail

## Overview

Shot Rail is a browser app that places up to six virtual cameras around a moving subject and shows what each sees. It uses PathKit for everything that is not a plain camera: the subject follows a closed road (`followPath` with `alignToPath`), cameras orbit and aim at the subject (`orbitAround`, `aimAt`), the main camera can follow its own rail (`followPath` without `alignToPath`), and `motionLinter` checks the main camera's move.

PathKit's `followPath` moves an entity at constant speed only. The app's "speeding up and slowing down" (Requirement 3.4) is produced entirely by app code: the subject is baked once, at a higher frame rate than is displayed, covering exactly one lap; a pure `Frame_Remap` function then picks, for each displayed frame, which baked frame to read. This document fixes the oversampled bake, the remap formula, the two-target camera arrangement, the `Fill_Fraction` function, the scene-arrangement spike (S6) and its two possible outcomes, the four shot builders, and every named constant, before any interface code is written.

This design treats PathKit's public surface as fixed and quotes it verbatim from `packages/pathkit/src/index.ts`, `scene.ts`, `bake.ts`, `evaluate.ts`, `linter.ts`, `curve.ts` and `arclength.ts`. Open question 17 is resolved below: the brief's names `followPath`, `alignToPath`, `orbitAround`, `aimAt` match PathKit's constraint `type` discriminants exactly (`FollowPathConstraint.type === 'followPath'` etc.); `alignToPath` is an optional boolean field of `FollowPathConstraint`, defaulting to `false`.

## Architecture

```mermaid
graph TB
  subgraph "src/logic (pure, no DOM, no Three.js)"
    constants[constants.ts]
    lens[lens.ts — Lens_Module]
    labels[labels.ts — Label_Module]
    fill[fill.ts — Fill_Fraction, bounding box, projection]
    frameMapper[frame-mapper.ts — Frame_Mapper]
    frameRemap[frame-remap.ts — Frame_Remap]
    targetConverter[target-converter.ts — Target_Converter]
    shotBuilders[shot-builders.ts — Shot_Builder x4]
    sceneSet[scene-set.ts — builds the Camera scene(s), Outcome A or B]
    findings[findings.ts — plain-words table]
    contrast[contrast.ts — contrast ratio]
    storage[storage.ts — localStorage wrapper]
  end
  subgraph "src/view (Three.js + DOM)"
    rig[CameraRig — orchestrates bake/evaluate/re-bake]
    mainView[Main camera view]
    grid[Coverage_Grid]
    stage[Stage_Overview]
    strip[Shot_Strip]
    capture[Capture]
    timeline[Timeline UI]
    panels[Controls, Readout, About_Panel]
  end
  pathkit["packages/pathkit/src/index.ts"]

  constants --> lens & labels & fill & frameRemap & shotBuilders
  frameRemap --> targetConverter
  targetConverter --> sceneSet
  shotBuilders --> sceneSet
  sceneSet --> rig
  rig --> pathkit
  rig --> mainView & grid & stage & strip & capture
  findings --> rig
  lens & labels & fill --> panels
  timeline --> rig
  storage --> panels
```

Two data flows run per re-bake:

```mermaid
sequenceDiagram
  participant UI as Settings UI
  participant Rig as CameraRig
  participant PK as PathKit

  UI->>Rig: subject or road changed
  Rig->>PK: bake(subjectScene)  (fps=240, 1 lap)
  PK-->>Rig: BakedData (subject)
  Rig->>Rig: for f in 0..N-1: b = remap(f); evaluateEntity(subject, b) -> Target_Converter
  Rig->>Rig: build camera scene(s) via scene-set.ts
  Rig->>PK: bake(cameraScene...)
  PK-->>Rig: BakedData (cameras)
  Rig->>PK: motionLinter(cameraScene, bakedCameras)
  PK-->>Rig: Finding[]
  Rig-->>UI: ready, Timeline stays paused
```

```mermaid
sequenceDiagram
  participant Timeline
  participant Rig as CameraRig
  participant PK as PathKit
  Timeline->>Rig: evaluate(cameraId, displayedFrame, out)
  Rig->>PK: evaluateEntity(bakedCameras, cameraId, displayedFrame, out)
  PK-->>Rig: out written in place
  Rig-->>Timeline: out (no allocation)
```

## Components and Interfaces

All signatures below are exact; function bodies are not part of this document.

### Sample prompt (task 56, Requirements 10.7 to 10.13)

Why: choosing a sample replaces all cameras with one (Requirement 10.3). A User who had added cameras lost them without a warning, and the old label "Sample shot" read as if it edited the selected camera.

- **Label.** "Load sample (replaces all)". The longer "Load sample (replaces all cameras)" is about 235 px at 14 px; the left rail has about 218 px inside its padding, so it would wrap. The tooltip is unchanged.
- **Where it sits.** A `div.sample-prompt` inside the menu's own `.field` wrapper, after the select, so it appears directly under the menu. It is hidden with the `hidden` attribute (the existing `#controls-column [hidden]` rule applies). It has the panel's accent border and selected tint, 13 px text, and two 32 px buttons side by side ("Keep mine" on the left) that use the generic button style. No new colour, no animation.
- **What it says.** `Replace your N cameras with the sample "NAME"?` in a `<p role="alert">`, then the buttons "Replace" and "Keep mine". The text and the labels come from `samples-menu-rules.ts` (`sampleConfirmText`, `SAMPLE_REPLACE_LABEL`, `SAMPLE_KEEP_LABEL`); the rule "ask when there is more than one camera" is `sampleNeedsConfirm`.
- **Flow.** On `change`: if `sampleNeedsConfirm(getCameraCount())`, remember the pending index, show the prompt, write the question (the select keeps showing the pending sample) and load nothing. Otherwise load at once as before. Replace: hide, `onLoad(pending)`, and if it returns false show the previous sample. Keep mine and Escape: hide, show the previous sample, call `onKeep(count)` (main.ts writes `sampleKeptMessage(count)` to the Status line). A second pick while the prompt is open only rewrites the question and the pending index.
- **Focus order.** Opening the prompt moves focus to "Keep mine" (only when it was closed, so the arrow keys on the select can still step on to another sample). The buttons sit in the order "Keep mine", "Replace" (the safe choice first), so one Tab from the opening focus reaches Replace; Enter or Space presses the focused button. After either choice focus returns to the select.
- **Not tested by the Test_Suite.** The prompt is DOM code, so only the three text functions, the count rule and the two labels are tested.

### constants.ts

See "Named constants" below. No logic, only exported `const` values and the derived ones computed at module load (e.g. `BAKE_FPS = FRAME_RATE * BAKE_OVERSAMPLE`).

### lens.ts — Lens_Module

```ts
export interface FieldOfView {
  horizontalDeg: number;
  verticalDeg: number;
}
export function fieldOfViewForFocalLengthMm(focalLengthMm: number): FieldOfView;
```
Pure. Throws `Error` naming the invalid value when `focalLengthMm` is not finite or `<= 0` (Requirement 4.6, 4.7). Internally uses radians (`Math.atan`), converts to degrees only in the returned object (Requirement 4.8).

### labels.ts — Label_Module

```ts
export type AngleLabel = 'low angle' | 'eye level' | 'high angle' | 'overhead';
export type FramingLabel = 'close-up' | 'medium' | 'wide';

export function angleLabel(elevationDeg: number): AngleLabel;
export function framingLabel(fillFractionPercent: number): FramingLabel;
```
Both pure. `angleLabel` is total over finite input (no documented error case in Requirement 5). `framingLabel` throws `Error` naming the invalid value when `fillFractionPercent` is not finite or outside `[0, 100]` (Requirement 6.8).

### fill.ts — Fill_Fraction and its inputs

```ts
// (a) 8 oriented-box corners in world space, written into a preallocated buffer.
export function subjectBoxCorners(
  position: Vec3, rotation: Quat, halfExtents: Vec3, out: Float64Array /* length 24 */
): Float64Array;

// (b) projects world points into NDC; returns false iff any point is behind the camera.
export function projectToNdc(
  worldPoints: Float64Array, count: number,
  cameraPosition: Vec3, cameraRotation: Quat,
  verticalFovRad: number, aspect: number,
  outNdc: Float64Array /* length 2 * count, x,y interleaved */
): boolean;

// (c) percentage fill of the frame, clipped to [0, 100].
export function fillFractionPercent(ndc: Float64Array, pointCount: number): number;
```
All pure, all write into caller-supplied buffers (no per-call allocation, matching Requirement 11.11 for the app's own evaluation path). Each throws `Error` naming the index and value for non-finite input coordinates or a `pointCount < 1`. `fillFractionPercent` never sees the in-front flag; the pure helper `framingPercent(...)` (also in `fill.ts`, signature below) calls `subjectBoxCorners`, `projectToNdc` and `fillFractionPercent`, and returns `100` when `projectToNdc` returns `false`; see "Fill_Fraction function" below for the exact contract between the three.

### frame-mapper.ts — Frame_Mapper

```ts
export function scrubToFrame(scrubValue: number, lastFrame: number): number;      // clamp, round, whole
export function frameToSeconds(frame: number, fps: number): number;
export function secondsToFrame(seconds: number, fps: number): number;             // inverse of frameToSeconds
```
`scrubToFrame` throws `Error` naming the value when `scrubValue` is not finite (Requirement 11.5); otherwise rounds to the nearest whole frame and clamps to `[0, lastFrame]` (Requirement 11.3, 11.4). `frameToSeconds`/`secondsToFrame` round-trip exactly for every whole frame in range (Requirement 11.6).

### frame-remap.ts — Frame_Remap

```ts
export function remapDisplayedFrame(
  displayedFrame: number,
  lapFrames: number,       // LAP_FRAMES
  bakedLapFrames: number,  // BAKED_LAP_FRAMES
  easeAmplitude: number,   // EASE_AMPLITUDE
): number; // whole baked frame in [0, bakedLapFrames - 1]
```
Pure (Requirement 3.5). Throws `Error` naming the invalid value when `displayedFrame` is not a whole number `>= 0` (Requirement 3.17, 23.16). See "Oversampled bake and Frame_Remap" below for the formula.

### target-converter.ts — Target_Converter

```ts
export function buildKeyframedTarget(
  bakedSubject: BakedData,
  subjectEntityId: string,
  displayedFrameCount: number,
  remap: (displayedFrame: number) => number,
  heightOffsetM: number,          // 0 for the true-subject target, h_i for a centre target
): { keyframes: { frame: number; position: Vec3 }[] };
```
Pure given its inputs. Produces exactly `displayedFrameCount` keyframes, one per displayed frame `0..N-1`, each equal to `evaluateEntity(bakedSubject, subjectEntityId, remap(f))`'s position, shifted by `(0, heightOffsetM, 0)` (Requirement 8.11, 8.14).

### shot-builders.ts — Shot_Builder

```ts
export type ShotType = 'push-in' | 'orbit' | 'tracking' | 'crane';

export interface CameraPlacement {
  bearingDeg: number;     // measured from +Z toward +X
  heightM: number;        // relative to subject centre
  horizontalDistanceM: number;
  lensMm: number;
}

export function buildCameraScene(
  shotType: ShotType,
  placement: CameraPlacement,
  shotLengthFrames: number,
  subjectTarget: Target,              // the true-subject keyframed target, shared
  centreTarget: Target,               // this camera's shifted centre target (ignored by push-in/crane rail position, used by their aimAt)
  cameraId: string,
  path: { points: Vec3[]; closed: boolean } | null, // null => PLACEHOLDER_PATH
): Scene;
```
Pure. Returns a one-entity `Scene` (`fps = FRAME_RATE`, `frameCount = shotLengthFrames`) that `validateScene` accepts (Requirement 8.6). Used both for the Main_Camera (any of the 4 types) and for every non-main camera, which is always built with `shotType = 'tracking'`, `speed = 0` (Angle mode default, per decision 6 of the brief and Requirement 7.7).

### scene-set.ts — scene arrangement (Outcome A / B)

```ts
export interface SceneSet {
  scenes: { scene: Scene; cameraIds: string[] }[]; // 1 entry for Outcome A, 2 for Outcome B
  mainCameraId: string;
}
export function buildSceneSet(
  mainCameraId: string,
  cameras: Map<string, { shotType: ShotType; placement: CameraPlacement }>,
  shotLengthFrames: number,
  subjectTarget: Target,
  centreTargets: Map<string, Target>,
  roadPoints: { points: Vec3[]; closed: boolean } | null,
  outcome: 'A' | 'B', // fixed at build time from the recorded S6 result, not re-tested at runtime
): SceneSet;
```
This is the only module whose code differs between Outcome A and Outcome B (see "Camera scene arrangement" below). Everything above and below it is outcome-agnostic: it consumes/produces `SceneSet`, not a fixed scene count.

### CameraRig (src/view)

```ts
export interface CameraRig {
  bake(settings: RigSettings, subjectBaked: BakedData): void; // re-bakes camera scene(s); never auto-plays
  evaluate(cameraId: string, displayedFrame: number, out: OutBuffer): OutBuffer; // no allocation
  findingsForMain(): Finding[];
  placementOf(cameraId: string): { bakedScene: BakedData; sceneIndexInSet: number };
}
```
`bake` also triggers a subject re-bake first when the subject or road changed (cached otherwise), then rebuilds the `SceneSet` and bakes each scene in it, then runs `motionLinter` once per scene that contains the main camera and keeps only findings whose `entityId === mainCameraId` (Requirement 8.10, 9.1, 7.13/8.13 cross-reference).

## Data Models

```mermaid
classDiagram
  class Scene { fps: number; frameCount: number; path; targets; entities }
  class Entity { id: string; forwardAxis: AxisToken; upAxis: AxisToken; constraints: Constraint[] }
  class CameraSetting { id: string; shotType: ShotType; bearingDeg; heightM; horizontalDistanceM; lensMm }
  class RigSettings { shotLengthFrames: number; mainCameraId: string; cameras: CameraSetting[]; road: RoadSetting; subjectKind: "car" }
  class RoadSetting { points: Vec3[]; closed: true }
  class SceneSet { scenes: { scene: Scene; cameraIds: string[] }[]; mainCameraId: string }
  RigSettings --> CameraSetting
  RigSettings --> RoadSetting
```

Camera ids are fixed strings `cam-1` .. `cam-6`, one per Coverage_Grid slot; the subject entity id is the fixed string `subject`. Target names: `subject` (true position, shared by every camera's `aimAt` and by the Stage_Overview) and `centre-cam-1` .. `centre-cam-6` (one per camera, each shifted by that camera's current height). A camera that changes height only needs its own `centre-<id>` target rebuilt; `subject` is unaffected, but because `Target_Converter` output feeds directly into the `Scene.targets` record that is handed to `bake`, in practice the whole camera scene is still re-baked on any setting change (Requirement 8.12), it is only the *re-derivation* of the unaffected target that is skippable, which is left as an internal optimisation, not a correctness requirement.

## Oversampled bake and Frame_Remap

**Subject bake.** One lap only, not the whole shot:

- `fps = BAKE_FPS = FRAME_RATE * BAKE_OVERSAMPLE = 30 * 8 = 240` (a positive integer; `validateScene` requires this).
- `frameCount = BAKED_LAP_FRAMES = LAP_FRAMES * BAKE_OVERSAMPLE = 240 * 8 = 1920`.
- `path = Road` (closed).
- One entity `subject` with one constraint: `followPath { order: 0, influence: 1, speed: roadLength / LAP_SECONDS, startOffset: 0, alignToPath: true }`, where `LAP_SECONDS = LAP_FRAMES / FRAME_RATE = 240 / 30 = 8` and `roadLength = createArcLengthTable(createCurve(points, true)).length`, computed once in app setup code with the same inputs `bake` uses internally (`bake` always calls `createCurve`/`createArcLengthTable` itself from `scene.path`; the app duplicates that one computation to get `roadLength` as a number it can divide by, not to replace PathKit's own baking).

Travelled distance at baked frame `b` (from `applyFollowPath`, `travelled = startOffset + speed * frame / fps`): `travelled(b) = (roadLength / 8) * b / 240 = roadLength * b / 1920`. So `travelled(1920) = roadLength`, i.e. baked frame 1920 would complete exactly one lap and the closed-path table wraps it to the same point as `travelled(0) = 0`. Baked frames `0..1919` are the lap; frame `1920` is never requested.

**Frame_Remap.** Displayed frame `f` (whole, `>= 0`) maps to a baked frame `b` in `[0, 1919]`:

1. `u = (f mod LAP_FRAMES) / LAP_FRAMES` — integer remainder first, then divide, so `u` is always one of the 240 exact fractions `0/240 .. 239/240`.
2. `s = u + EASE_AMPLITUDE * sin(2*pi*u) / (2*pi)`, `EASE_AMPLITUDE = 0.5` (default for the user to confirm).
3. `b = min(round(s * BAKED_LAP_FRAMES), BAKED_LAP_FRAMES - 1)`.

**Why this satisfies Requirements 3.5–3.9:**

- `s(0) = 0` and `s(1) = 1 + 0.5*sin(2*pi)/(2*pi) = 1 + 0 = 1`, so the lap boundary maps `u=0` to `b=0` and (in the limit) `u=1` to `b=1920`, which the modulo in step 1 turns into `remap(LAP_FRAMES) = remap(0) = 0` (Requirement 3.6, 3.7): at `f = LAP_FRAMES = 240`, `u = 0` again, exactly as required — the "start of the next lap" is baked frame 0 of the same one-lap bake, read again.
- `s'(u) = 1 + EASE_AMPLITUDE * cos(2*pi*u)` ranges over `[1 - 0.5, 1 + 0.5] = [0.5, 1.5]`, strictly positive everywhere, so `s` is strictly increasing on `[0,1]`; composed with the non-decreasing floor/round in steps 1 and 3, `b` never decreases as `f` increases within a lap (Requirement 3.8). Note "never decrease" (not "always increase") is satisfied even though the final `round` can repeat a baked frame for two adjacent `u` values near the slowest point.
- Because `s'` varies with `u`, the baked-frame step per displayed frame varies too, giving different speeds at different displayed frames (Requirement 3.9): near `u = 0.5` (`cos = -1`), `s' = 0.5`, so one displayed frame advances about `0.5 * (1920/240) = 4` baked frames; near `u = 0` or `u = 1` (`cos = 1`), `s' = 1.5`, advancing about `12` baked frames.
- `b` is always `round(...)`, an integer, and the `min(..., 1919)` guards the one place floating-point rounding at `u` just below 1 could otherwise produce `1920` (out of PathKit's valid frame range for `evaluateEntity`).

**Error magnitude.** The baked step length is `roadLength / BAKED_LAP_FRAMES = roadLength / 1920`; for the default 120 m road that is `0.0625` m. Picking a single nearest baked frame instead of interpolating between two gives a worst-case position error of half a baked step: `L / (2 * BAKE_OVERSAMPLE * LAP_FRAMES) = 120 / (2*8*240) = 120/3840 = 0.03125` m, about 3 cm. The per-displayed-frame *step size* itself can be off by up to one baked frame from the ideal (non-integer) value `s'(u) * 8`; at the slowest point (ideal step 4) a one-frame error is 25% of that step, at the fastest point (ideal step 12) it is about 8%.

**Alternative rejected.** Reading the two baked frames nearest the ideal (non-integer) `s*BAKED_LAP_FRAMES` and blending position/rotation was rejected: rotation needs `slerp`, which the app would have to re-implement or import from PathKit's math exports, and — more importantly — the subject's position, orientation and the camera's keyframed target would no longer all come from the *same* baked frame, breaking the invariant Requirement 3.4 states explicitly ("the Shot_Rail_App SHALL read the Subject's position and orientation, and the keyframed target for the Cameras, from that same baked frame"). Doubling `BAKE_OVERSAMPLE` to 16 halves the position error to about 1.5 cm at the cost of a bigger one-off bake: the subject bake holds `1920*2 = 3840` frames (for `BAKE_OVERSAMPLE=16`, `BAKED_LAP_FRAMES = 3840`) times 7 `Float64Array` numbers times 8 bytes, about 215 KB; at the current `BAKE_OVERSAMPLE = 8` (1920 frames) that figure is `1920 * 7 * 8 = 107,520` bytes, about 107 KB, one-off and not per frame.

**Interaction with the 1024-entry arc-length table.** The table (`packages/pathkit/src/arclength.ts`) is built once per `bake` call from `scene.path`, independent of `frameCount`; it always has 1024 entries, 1023 chord intervals. For the 120 m default road its mean chord length is about `120/1023 ≈ 0.117` m, larger than the 0.0625 m baked step, so several consecutive baked frames fall inside one table chord interval. This is not a problem: `parameterAtDistance` interpolates `t` from distance with a monotone cubic Hermite spline (continuous, not piecewise-chord), and `pointAtDistance` then calls `curve.pointAt(t)`, which evaluates the exact Catmull-Rom curve at that `t` — baked positions always lie exactly on the curve, never on a chord approximation. Oversampling the bake does not need a bigger table, and the table's accuracy note (degraded accuracy above ~100 points, `1024/100 ≈ 10.2` samples per segment) is orthogonal to `BAKE_OVERSAMPLE`: it is about table resolution relative to the road's *own* point count, not about how many baked frames are read from it. Spike S1 should not assert a specific spacing-deviation number; it should measure the deviation once, print it, and assert against a tolerance chosen after seeing that first measurement (a self-referential "it equals what we observed" assertion defeats the point of a regression test).

**Whole-frame rule.** `evaluateEntity` (`packages/pathkit/src/evaluate.ts`) throws unless `frame` is `Number.isInteger(frame) && frame >= 0 && frame < baked.frameCount`. There is no sub-frame interpolation anywhere in PathKit's public surface. Consequently: the subject is read only at integer baked frames produced by `Frame_Remap`; cameras are read only at integer displayed frames (`0..shotLengthFrames-1`); the Timeline's scrub value is rounded to a whole frame by `Frame_Mapper.scrubToFrame` and clamped to `[0, lastFrame]`. Forced edge cases for `scrubToFrame`: input `-0` must clamp/round to `0` (not `-0`, since `Object.is(-0, 0)` is false but `-0 === 0` is true — the function must return a value that prints as `"0"`, achieved by adding `0` after rounding, e.g. `Math.round(x) + 0`, or equivalently relying on `Math.max(0, ...)` which already never yields `-0` for non-negative clamped results); input exactly `lastFrame + 0.5` must round to `lastFrame` after clamping (clamp before round, or round then clamp — both must agree at this boundary, so the design fixes the order as clamp-then-round: clamp to `[0, lastFrame]` first using the unrounded value, then round); input `NaN` or `Infinity` must throw, not clamp.

Camera scenes run at `fps = FRAME_RATE = 30` with `frameCount = Shot_Length` (the user-chosen shot length), unrelated to the subject's internal 240 fps bake.

**Worked values** (`LAP_FRAMES = 240`, `BAKED_LAP_FRAMES = 1920`, `EASE_AMPLITUDE = 0.5`, `s(u) = u + 0.5*sin(2*pi*u)/(2*pi)`):

| f | u = (f mod 240)/240 | s(u) | b = min(round(s*1920), 1919) |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 1 | 1/240 ≈ 0.0041667 | 2π·u = 0.0261799, sin = 0.0261769; s = 0.0041667 + 0.5·0.0261769/6.283185 = 0.0041667 + 0.0020831 = 0.0062498 | round(0.0062498·1920) = round(11.9996) = 12 |
| 60 | 60/240 = 0.25 | 0.25 + 0.5·sin(π/2)/(2π) = 0.25 + 0.5·1/6.283185 ≈ 0.25 + 0.0795775 ≈ 0.3295775 | round(0.3295775·1920) = round(632.79) = 633 |
| 120 | 0.5 | 0.5 + 0.5·sin(π)/(2π) = 0.5 + 0 = 0.5 | round(0.5·1920) = 960 |
| 239 | 239/240 ≈ 0.9958333 | By symmetry s(1 − u) = 1 − s(u) (sin is odd), so s = 1 − 0.0062498 = 0.9937502 | round(0.9937502·1920) = round(1908.0004) = 1908; quick hand check: b(239) = 1920 − b(1) = 1908 |
| 240 | (240 mod 240)/240 = 0 | 0 | 0 |
| 241 | 1/240 (same as f=1) | same as f=1 | 12 |
| 599 | 599 mod 240 = 119; 119/240 ≈ 0.4958333 | 2π·u = π − 0.0261799 = 3.115413, sin = 0.0261769; s = 0.4958333 + 0.0020831 = 0.4979164 | round(0.4979164·1920) = round(955.9995) = 956 |

`f = 240` reproduces `f = 0`'s baked frame (`0`), and `f = 241` reproduces `f = 1`'s (`12`), confirming periodicity across the lap boundary (Requirement 3.7, and the continuity claim used by the orientation-continuity property below).

## Target_Converter and the two-target arrangement

For each displayed frame `f` in `0..Shot_Length-1`:

1. `b = remapDisplayedFrame(f, ...)`.
2. Read the subject's baked pose at baked frame `b` via `evaluateEntity(bakedSubject, 'subject', b, out)`. This is the position of the entity origin, defined to sit at the centre of the subject's oriented bounding box (`SUBJECT_CENTRE_HEIGHT` above the ground the Road is drawn at, so the Road's constant `y` equals `SUBJECT_CENTRE_HEIGHT`, and the car mesh is drawn offset downward from the entity origin by that amount).
3. Keyframe `f` of target `subject` = that position, unchanged (this is the "true Subject position" used by every `aimAt` and by the Label_Module's Elevation calculation, Requirement 5.9).
4. For each camera slot `i` with current height `h_i`, keyframe `f` of target `centre-<id>` = the same position shifted by `(0, h_i, 0)`.

Camera entity constraints, in fixed order: `orbitAround { order: 0, influence: 1, target: 'centre-<id>', radius: horizontalDistanceM, axis: '+Y', speed, startAngle: bearingDeg }`, then `aimAt { order: 1, influence: 1, target: 'subject' }` (Requirement 7.6, 7.7, 8.14).

From `applyOrbitAround`'s documented position formula for axis `+Y` (`a = {0,1,0}`, so `a.x+a.y+a.z = 1 > 0`, the "positive axis" branch): `p.x = centre.x + r*(cos·a.z + sin·a.y) = centre.x + r·sin(angle)`, `p.y = centre.y + r*(cos·a.x + sin·a.z) = centre.y`, `p.z = centre.z + r*(cos·a.y + sin·a.x) = centre.z + r·cos(angle)`, where `angle = startAngle + speed·frame/fps` in degrees, converted once to radians. So position = `centre + radius·(sin(angle), 0, cos(angle))`: bearing is measured from `+Z` toward `+X`, and the camera's `y` always equals the orbit centre's `y` — never the true subject's `y` — which is exactly why the centre target must be the *shifted* one: if `orbitAround` used the unshifted `subject` target directly, every camera would sit at the subject's own height regardless of the configured camera height.

Conversely `aimAt` must use the unshifted `subject` target, not `centre-<id>`: `aimAt`'s direction is `target position − entity position` (`applyAimAt` / `targetPositionAt`), and if it aimed at the shifted centre, a camera above or below the subject would aim level with its own height band rather than down or up at the actual subject, defeating the purpose of a high or low angle shot.

With this arrangement, exactly and in closed form at every baked/evaluated frame:

- Camera `y` = `centre.y` = `subject.y + h_i` (since `centre-<id>` was built as `subject + (0, h_i, 0)`).
- Horizontal distance from the subject = `radius` exactly (the orbit keeps `(x - centre.x)^2 + (z - centre.z)^2 = radius^2`, and `centre.x = subject.x`, `centre.z = subject.z`).
- `Elevation = atan2(h_i, radius)` in degrees (Requirement 5.9's "from the true Subject centre"; note `atan2`, not `atan`, so it is well-defined and signed for `h_i` of either sign, including `radius = 0` giving `±90°`, though `CAMERA_RADIUS_MIN` below prevents `radius = 0` in practice).
- `Straight_Line_Distance = sqrt(radius^2 + h_i^2)`.

Height `h_i` is defined relative to the subject centre and may be negative (a camera below subject-centre height, still above `CAMERA_HEIGHT_MIN` which itself encodes a ground-clearance floor for the car — see "Named constants"). Bearing is measured from `+Z` toward `+X` in degrees and wraps (any real value is reduced mod 360 by the trigonometric functions themselves; no explicit wrap code is needed because `sin`/`cos` are already periodic).

For the Main_Camera when its Shot_Type is `push-in` or `crane` (a `followPath` camera, not an orbiting one), the same `aimAt { target: 'subject' }` constraint is used (order 1, after the `followPath` at order 0); `Elevation` and `Straight_Line_Distance` for display purposes are then computed per displayed frame directly from the evaluated camera position and the evaluated true subject position (`atan2` and Euclidean distance on the two evaluated `Vec3`s), not from a closed form, because a rail camera's position is not expressed as `centre + radius·(...)`.

Spike S4 checks the orbiting-camera closed forms (height, horizontal distance, aim direction) against `evaluateEntity` output for a representative keyframed centre target and a handful of frames.

## Fill_Fraction function

Three pure functions, composed by the view layer:

```ts
subjectBoxCorners(position, rotation, halfExtents, out: Float64Array(24)): Float64Array
```
Writes 8 world-space corners. Local corner `i` (for `i` in `0..7`, bit pattern over `x,y,z`) is `(±hx, ±hy, ±hz)`; world corner = `rotateVec(rotation, localCorner) + position`.

```ts
projectToNdc(worldPoints, count, cameraPosition, cameraRotation, verticalFovRad, aspect, outNdc): boolean
```
For each point: `local = inverseRotate(cameraRotation, worldPoint - cameraPosition)` (camera looks down `-Z`, consistent with the camera entity's fixed `forwardAxis: '-Z'`, `upAxis: '+Y'`). `depth = local.z`. A point is in front of the camera iff `depth <= -NEAR_EPSILON`. If any point fails this, the function still writes all NDC values it can (clamped/left as computed) but returns `false`; the caller (`framingPercent`) must treat a `false` return as "return 100" per Requirement 6.8's intent (a subject that surrounds or crosses the camera plane cannot be meaningfully measured as a fraction less than full-frame, and must never be reported as more than 100 either — reporting exactly 100 satisfies both). When `depth <= -NEAR_EPSILON`: `x_ndc = (local.x / -depth) / (tan(verticalFovRad/2) * aspect)`, `y_ndc = (local.y / -depth) / tan(verticalFovRad/2)`.

```ts
fillFractionPercent(ndc, pointCount): number
```
`minX, maxX, minY, maxY` over the `pointCount` NDC pairs. `w = max(0, min(maxX, 1) - max(minX, -1)) / 2`; `h = max(0, min(maxY, 1) - max(minY, -1)) / 2` (frame spans `-1..1` on each axis, width 2 and height 2, so dividing by 2 turns a clipped span into a `[0,1]` fraction). Result = `100 * max(w, h)`, which by construction is always in `[0, 100]` (Requirement 6.8: never above 100). This function never sees the in-front flag: `framingPercent` returns `100` directly, bypassing this function, whenever `projectToNdc` returned `false`.

All three throw `Error` naming the index and value for a non-finite input coordinate, and `fillFractionPercent`/`projectToNdc` throw for `count`/`pointCount < 1`.

Composing helper in `fill.ts` (pure, the only caller of the three):

```ts
framingPercent(position: Vec3, rotation: Quat, halfExtents: Vec3, cameraPosition: Vec3, cameraRotation: Quat, verticalFovRad: number, aspect: number, scratchCorners: Float64Array /* 24 */, scratchNdc: Float64Array /* 16 */): number
```
It calls `subjectBoxCorners`, then `projectToNdc`; if `projectToNdc` returns `false` it returns `100`, otherwise it returns `fillFractionPercent(scratchNdc, 8)`.

**Hand-computed examples** (NDC values, frame `[-1,1] x [-1,1]`):

| Case | x range | y range | w | h | max(w,h) | Fill % | Label (framingLabel) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Height decides | [-0.2, 0.2] | [-0.5, 0.5] | (0.2-(-0.2))/2 = 0.2 | (0.5-(-0.5))/2 = 0.5 | 0.5 | 50 | medium (35–70 incl.) |
| Width decides | [-0.9, 0.9] | [-0.1, 0.1] | (0.9-(-0.9))/2 = 0.9 | (0.1-(-0.1))/2 = 0.1 | 0.9 | 90 | close-up (>70) |
| Partly outside | [-1.5, 0.5] | [-0.2, 0.2] | (min(0.5,1)-max(-1.5,-1))/2 = (0.5-(-1))/2 = 0.75 | (0.2-(-0.2))/2 = 0.2 | 0.75 | 75 | close-up (>70) |

**Realistic-pose sample** (all 8 corners, hand-computed; Requirement 23.19). Setup: camera at world `(0, 0, 10)` aimed at the origin, so with `forwardAxis '-Z'` and `upAxis '+Y'` its rotation is the identity and camera space is `world − (0, 0, 10)`. Box centred on the origin with identity rotation (car forward `+Z` along its length), half-extents `(0.9, 0.7, 2.2)` m, i.e. 1.8 m wide, 1.4 m high, 4.4 m long. Lens 50 mm, aspect 16:9: `tan(vfov/2) = 10.125 / 50 = 0.2025`, `tan(vfov/2) × aspect = 0.2025 × 16/9 = 0.36`. Formulas: `depth = z_world − 10`, `x_ndc = (x / −depth) / 0.36`, `y_ndc = (y / −depth) / 0.2025`.

| Corner | World (x, y, z) | depth (m) | x_ndc | y_ndc |
| --- | --- | --- | --- | --- |
| 1 | (−0.9, −0.7, +2.2) | −7.8 | −0.9 / 2.808 = −0.320513 | −0.7 / 1.5795 = −0.443178 |
| 2 | (+0.9, −0.7, +2.2) | −7.8 | +0.320513 | −0.443178 |
| 3 | (−0.9, +0.7, +2.2) | −7.8 | −0.320513 | +0.443178 |
| 4 | (+0.9, +0.7, +2.2) | −7.8 | +0.320513 | +0.443178 |
| 5 | (−0.9, −0.7, −2.2) | −12.2 | −0.9 / 4.392 = −0.204918 | −0.7 / 2.4705 = −0.283344 |
| 6 | (+0.9, −0.7, −2.2) | −12.2 | +0.204918 | −0.283344 |
| 7 | (−0.9, +0.7, −2.2) | −12.2 | −0.204918 | +0.283344 |
| 8 | (+0.9, +0.7, −2.2) | −12.2 | +0.204918 | +0.283344 |

(Denominators: `7.8 × 0.36 = 2.808`, `7.8 × 0.2025 = 1.5795`, `12.2 × 0.36 = 4.392`, `12.2 × 0.2025 = 2.4705`.) Every depth is at most `−NEAR_EPSILON`, so all corners are in front of the camera, and every `|x_ndc|` and `|y_ndc|` is below 1, so no clipping applies. Extremes come from the near corners: `minX = −0.320513`, `maxX = +0.320513`, `minY = −0.443178`, `maxY = +0.443178`. `w = (0.320513 − (−0.320513)) / 2 = 0.320513`; `h = (0.443178 − (−0.443178)) / 2 = 0.443178`. The height decides: `Fill = 100 × max(w, h) = 100 × 0.7 / 1.5795 = 44.3178`, i.e. **44.3 %** to 1 decimal place, label **"medium"** (35 to 70 inclusive). The test uses 44.3 to 1 decimal place as its hand-written expected value; it is not read from the code under test.

## Camera scene arrangement and spike S6

Interface consumed by the rest of the app, independent of outcome:

```ts
export interface CameraRig {
  bake(settings: RigSettings, subjectKeys: { subjectTarget: Target; centreTargets: Map<string, Target> }): void;
  evaluate(cameraId: string, frame: number, out: OutBuffer): OutBuffer;
  findingsForMain(): Finding[];
  placementMap(): Map<string, { scene: Scene; baked: BakedData }>; // which baked scene serves each cameraId
}
```

**Outcome A** (expected from reading `bake.ts`: `bake` builds exactly one `PathFrameContext`/arc-length table per call from `scene.path`, and nothing in `bakeEntity` restricts which entities may use `followPath` versus `orbitAround` within the same scene — orbit/aim entities simply never reference the path at all, since only `followPath` constraints read `path`). One camera scene: `path` = the Main_Camera's rail (`push-in`/`crane`) when applicable, otherwise `PLACEHOLDER_PATH`; entities `cam-1..cam-6` in fixed slot order (only existing cameras included); each orbiting/tracking camera has exactly `[orbitAround (order 0), aimAt (order 1)]`; the rail camera has exactly `[followPath (order 0, alignToPath: false, influence: 1), aimAt (order 1)]`; `motionLinter` runs on the whole scene, and `findingsForMain()` filters to `finding.entityId === mainCameraId`.

**Outcome B** (used only if S6 disproves Outcome A): scene 1 = the Main_Camera alone with its rail or `PLACEHOLDER_PATH`; scene 2 = every other camera, with `PLACEHOLDER_PATH`. Selecting a different camera as main re-bakes both scenes (the old main camera moves from scene 1 to scene 2 and vice versa). The main camera's Coverage_Grid tile and the main view are both drawn from scene 1's baked data. `motionLinter` runs on scene 1 only (it already contains only the main camera, so no filtering by `entityId` is needed).

```mermaid
graph LR
  subgraph "Outcome A: one scene"
    A1[cam-1 orbit] --- AS[camera scene]
    A2[cam-2 orbit] --- AS
    A3["main (rail or orbit)"] --- AS
    A4[cam-4 orbit] --- AS
  end
  subgraph "Outcome B: two scenes"
    B1["main (rail or orbit)"] --- BS1[scene 1: main only]
    B2[cam-2 orbit] --- BS2[scene 2: others]
    B3[cam-3 orbit] --- BS2
    B4[cam-4 orbit] --- BS2
  end
```

**S6 pass rule.** Bake the combined scene once and bake each camera alone (or each non-main camera together in an orbit-only scene) separately; Outcome A passes iff, for every camera, every baked position and rotation component (all 7 values per frame) in the combined scene matches the corresponding solo/orbit-only bake within `1e-9` absolute tolerance, for every frame. Any mismatch (e.g. one camera's `orbitAround` or `aimAt` picking up another camera's target by name collision, or any cross-entity leakage) fails S6 and selects Outcome B. The chosen outcome and the measured result go into `docs/build-notes.md` (Requirement 22.11); the user is not asked (Requirement 8.13, 22.10). The only module that differs between outcomes is `scene-set.ts`'s `buildSceneSet`; `CameraRig`, the Coverage_Grid, the Stage_Overview and the Readout all consume the outcome-agnostic `SceneSet`/`placementMap()` interface above.

## Shot builders

| Shot_Type | Entities & constraints (order) | Targets used | Path used |
| --- | --- | --- | --- |
| tracking (default for every non-main camera, and selectable for the Main_Camera) | `orbitAround(0)` speed 0, fixed offset; `aimAt(1)` | `centre-<id>` (orbit), `subject` (aim) | `PLACEHOLDER_PATH` (never a `followPath`, so the path is unused but must still be valid) |
| orbit | `orbitAround(0)` speed = `ORBIT_SWEEP_DEG / (Shot_Length / FRAME_RATE)` deg/s, `startAngle = bearingDeg`; `aimAt(1)` | `centre-<id>`, `subject` | `PLACEHOLDER_PATH` |
| push-in | `followPath(0)` `alignToPath: false`, `influence: 1`; `aimAt(1)` | `subject` (aim only; no orbit target) | straight 2-point open rail, start → end per below |
| crane | `followPath(0)` `alignToPath: false`, `influence: 1`; `aimAt(1)` | `subject` | straight 2-point open rail, start → end per below |

All four pass `validateScene`; entity and constraint order is fixed with `orbitAround` (or `followPath`) always before `aimAt` (Requirement 8.7).

**Rail geometry** (design defaults, for the user to confirm):

- Push-in: start = true subject position at displayed frame 0, offset by `(bearingDeg, horizontalDistanceM, heightM)` using the same `centre + radius·(sin,0,cos)` convention as orbiting cameras, i.e. start `= subjectPos(0) + (radius·sin(bearing), height, radius·cos(bearing))`. End = true subject position at the last displayed frame, offset by the same bearing with `horizontalDistanceM` and `heightM` both multiplied by `PUSH_IN_END_RATIO = 0.4` (camera ends closer and lower/higher proportionally).
- Crane: start = same as push-in's start. End = same horizontal position as start (`x, z` unchanged), `height + CRANE_RISE_M` (6 m risen), i.e. end `= start + (0, CRANE_RISE_M, 0)`.
- Both rails are straight 2-point open paths (`closed: false`), so `createCurve` accepts them (`n = 2 >= 2`, and start ≠ end is required — see "Decisions for the user to confirm" for the degenerate case where start equals end).
- The camera does not track the moving subject along the rail; only `aimAt` keeps it looking at the subject as the subject moves and the camera itself moves along its fixed rail. The About_Panel states this (two independent motions: rail position is a pure function of elapsed rail distance, aim direction is a pure function of current subject position).
- Rail speed = `railLength * FRAME_RATE / Shot_Length` m/s, so that `travelled(Shot_Length - 1) = railLength * (Shot_Length-1)/Shot_Length < railLength` — the camera reaches but never exceeds the rail on the very last evaluated frame, deliberately finishing one frame short of `travelled == railLength`, so `isHeld`/`path-end-reached` (which fires at the first frame where `travelled >= length`) never fires at a frame the user actually sees, avoiding a spurious finding on every push-in/crane shot.

**Re-bake scheduling.** Any setting change (`RigSettings` field, camera list, shot length, subject or road) marks the rig dirty. At most one re-bake happens per animation frame (changes within the same frame coalesce). The subject bake is cached and only redone when the subject kind or the road points change (not on camera-only changes, matching Requirement 8.10's separation of subject and camera scenes). Playback never auto-starts after a re-bake (Requirement 8.15, 11.14).

## Frame_Mapper, Lens_Module, Label_Module, Road validation, contrast, storage, findings, samples, keys, rendering, layout

### Road validation

The Road is a `{ points: Vec3[]; closed: true }` with all points sharing one `y` (Requirement 3.11). `createCurve` (`packages/pathkit/src/curve.ts`) throws a plain `Error` (not `SceneError`) for `< 2` points unconditionally, `< 3` points when closed, or any coincident consecutive points (including last-to-first when closed); `validateScene` does not check point count at all. The app therefore validates the Road itself, before calling `bake`, against `ROAD_POINT_LIMITS = { min: 3, max: 100 }` (Requirement 3.13), producing its own message naming the count and the range, and separately re-throws/wraps whatever `createCurve` throws for a flat/coincident-point defect so the user sees one consistent message style either way.

KI-11 (`.kiro/docs/known-issues.md`, not reproduced verbatim here) is unrelated to the 100-point cap: on a closed path with `alignToPath`, the rotation-minimising normal does not always return to its starting value after one lap on a twisted 3D loop — measured drift 0° for a flat circle, tilted circle, flat figure-8 and wavy circle, but 52.4° for a 3D figure-8 and 127.5° for a trefoil. A flat road (constant `y`, so the tangent is always horizontal) avoids this because with the Road's initial normal `(0,1,0)` and a horizontal tangent, every reflection used by the rotation-minimising frame keeps the normal pointing straight up; Requirement 3.11 (flat road) is what prevents KI-11 from ever being observed here, not the point-count cap. The 100-point maximum instead comes from the arc-length table's own accuracy note: above about 100 points the fixed 1024-entry table gives fewer than about 10 samples per segment and length/position accuracy degrades. **Requirement 3.13 currently cites "known issue KI-11" for the 3-to-100 point range; this attributes the upper bound to the wrong mechanism.** This design recommends the user reword 3.13 to cite the arc-length table's accuracy note for the upper bound and (optionally) KI-11 separately for why the road must stay flat; this document does not edit requirements.md.

### contrast.ts

```ts
export function contrastRatio(fg: RgbColor, bg: RgbColor): number; // WCAG relative-luminance ratio, >= 1
```
Pure. Tested over every text/background pair in the palette against `CONTRAST_MIN_RATIO = 4.5`, and over every non-text pair against `NON_TEXT_CONTRAST_MIN = 3` (a view-side constant in `palette.ts`; `src/logic/constants.ts` is not changed). See "Restyle", R1.

### storage.ts

```ts
export function readSetting<T>(key: string, fallback: T): T;   // never throws
export function writeSetting<T>(key: string, value: T): void; // never throws
```
Both wrap every `localStorage` access in try/catch; on any thrown error (including a `localStorage` that does not exist), `readSetting` returns `fallback` and `writeSetting` silently does nothing (Requirement 20.2, 20.3).

### Plain-words findings table (findings.ts)

| `motionLinter` code | Severity | Plain wording | One-line explanation |
| --- | --- | --- | --- |
| `path-end-reached` | Note | "Camera reaches the end of its rail" | The rail camera has travelled its full length; it holds its final position for the rest of the shot. |
| `rotation-conflict` | Warning | "Two things are steering the camera's rotation" | More than one constraint (for example aim and an aligned rail) is trying to set the camera's facing at once. |
| `aim-vertical` | Warning | "Camera points almost straight up or down" | Looking nearly vertical makes the camera's "up" direction unstable from one frame to the next. |
| `speed-spike` | Warning | "Camera suddenly speeds up" | This frame's movement is more than three times the shot's typical speed. |
| `roll-change` | Warning | "Camera tilts sharply between frames" | The camera's horizon rotates by more than the comfortable per-frame limit. |

### Samples (starting values, to be tuned)

| Sample | Shot_Type | Bearing | Height | Horizontal distance | Lens |
| --- | --- | --- | --- | --- | --- |
| Orbit around the car | orbit | 0° | 1.5 m | 8 m | 35 mm |
| Push-in from a low camera | push-in | 30° | -0.3 m | 12 m (start) | 50 mm |
| Crane up | crane | 180° | 0.5 m (start) | 10 m | 35 mm |

### Keyboard map (proposed)

| Control | Key |
| --- | --- |
| Play / Pause | Space |
| Step back one frame | Left arrow |
| Step forward one frame | Right arrow |
| Go to first frame | Home |
| Go to last frame | End |
| Angle mode tab | A |
| Move mode tab | M |
| Select camera 1–6 | 1–6 |
| Cycle lens preset | L |
| Zoom lens in | + (and =) |
| Zoom lens out | - |
| Cycle shot type | S |
| Toggle thirds guide | T |
| Toggle safe-area guide | G |
| Capture current frame | C |
| Open About panel | ? |

Each action has exactly one primary key (= is an alias of +); none collides with a common browser shortcut (`Space`/arrows are standard for native `<video>`-like widgets and are safe when focus is inside the app's own controls, not the address bar) or a common screen-reader single-letter navigation key in browse mode (screen readers intercept single letters only in their own browse mode, not when a widget has focus and the app's own `keydown` handler is attached to that widget).

### Rendering layer

Two WebGL contexts total, not eight: one shared auxiliary `THREE.WebGLRenderer` used in turn for the Coverage_Grid tiles, the Shot_Strip and the Stage_Overview — after each of its renders, the result is copied into that view's own 2D `<canvas>` via `drawImage` immediately, before the shared renderer is reused for the next view — and one main `THREE.WebGLRenderer` for the main camera view and for Capture. The Coverage_Grid renders only while Angle_Mode is active, and only on a settings change or, while the Timeline is playing, at `PLAYBACK_RATE_GRID` (10 Hz), never every display frame (Requirement 7.9, 7.10). The playback loop advances whole frames using a time accumulator, capped by `PLAYBACK_MAX_CATCHUP_FRAMES` so a slow frame cannot cause a large jump (it drops the backlog instead of racing to catch up). `prefers-reduced-motion: reduce` removes interface transitions (mode switches, panel open/close) and replaces them with instant jumps, but leaves the subject's eased speed profile (`Frame_Remap`) untouched during playback, per Requirement 19.6's explicit carve-out — "motion" here means interface animation, not the simulated camera subject.

WHILE Move_Mode is active, the Coverage_Grid tile pictures are hidden and the line 'Camera views are shown in Angle mode (key A).' is shown in their place; the pictures are drawn again when Angle_Mode becomes active (Requirement 7.1). The tiles' DOM is kept, not rebuilt, on a mode change.

Controls by mode (Requirements 7.13, 7.14, 8.16): the controls have four panels. The cameras panel holds the camera list and Add camera. The placement panel holds only bearing, height and Horizontal_Distance. The Straight_Line_Distance is in the Readout and is shown in both modes. The lens panel holds the four lens preset squares (24, 35, 50, 85) and the slider; the squares take the place of the old lens menu, and "Custom" with the lens in mm is shown beside the Lens header while the lens is between presets (Requirement 4.11). The shot panel holds Shot_Type, Shot_Length and the 'Main camera: <id>' line. The cameras, placement and lens panels are shown in Angle_Mode only, and the shot panel in Move_Mode only. The sample menu, the guides, the Timeline and the Readout are shown in both modes. The Motion_Check is shown in both modes as the Motion_Check_Button in the Status_Block, which opens a popover above it with the list of Findings inside (see "Restyle", R5); it is not a list in the right-hand column any more. A panel is hidden with the `hidden` attribute. The DOM is kept and rows are updated in place, not rebuilt. When a mode change hides the element that has focus, focus moves to the button of the mode that is now active (Requirement 7.14).

### Project layout

```
apps/shot-rail/
  package.json, package-lock.json, tsconfig.json, vite.config.ts, .gitignore, README.md, THIRD_PARTY.md
  docs/
    build-notes.md, sources.md
  src/
    logic/
      constants.ts, lens.ts, labels.ts, fill.ts, frame-mapper.ts, frame-remap.ts,
      target-converter.ts, shot-builders.ts, scene-set.ts, findings.ts, contrast.ts, storage.ts
    view/
      camera-rig.ts, main-view.ts, coverage-grid.ts, stage-overview.ts, shot-strip.ts,
      capture.ts, timeline.ts, controls.ts, readout.ts, about-panel.ts
  test/
    logic/  (mirrors src/logic/)
    view/   (mirrors src/view/, where testable without a real browser)
    spike/  (S1–S6)
```

`tsconfig.json` uses `"module": "NodeNext"` and `"type": "module"`; every relative import in `src/` and `test/` ends in `.js` (e.g. `import { FRAME_RATE } from '../logic/constants.js'`). `vite.config.ts` sets `base: '/PathKit/shot-rail/'` and `server.fs.allow` including the repository root, so the dev server may serve `packages/pathkit/src/index.ts` from outside `apps/shot-rail/` — **this must be verified in a real browser dev-server session by the user**, since Vite's `fs.allow` behaviour cannot be exercised by a Vitest run. PathKit is imported only via the relative specifier from `apps/shot-rail/src/logic/*.ts`: `../../../../packages/pathkit/src/index.js` (four `../`: out of `logic/`, out of `src/`, out of `shot-rail/`, out of `apps/`, landing at the repository root, then into `packages/pathkit/src/index.js`). This path depends on the exact depth of the proposed layout above (`apps/shot-rail/src/logic/x.ts` is 4 levels below the repository root); if any task implementation nests `logic/` more deeply, the specifier must grow by one `../` per extra level — this is flagged explicitly so the task that first writes such an import double-checks the count rather than copying this string unchecked.

## Named constants

All in `apps/shot-rail/src/logic/constants.ts`.

| Name | Value | Unit | Purpose | Derived / default |
| --- | --- | --- | --- | --- |
| `FRAME_RATE` | 30 | fps | Displayed frame rate | design default |
| `BAKE_OVERSAMPLE` | 8 | — | Baked frames per displayed frame | design default |
| `BAKE_FPS` | 240 | fps | Subject bake rate | derived: `FRAME_RATE * BAKE_OVERSAMPLE` |
| `LAP_FRAMES` | 240 | displayed frames | Frames per lap at `FRAME_RATE` | design default (Requirement glossary) |
| `BAKED_LAP_FRAMES` | 1920 | baked frames | Subject bake length (one lap) | derived: `LAP_FRAMES * BAKE_OVERSAMPLE` |
| `LAP_SECONDS` | 8 | s | Lap duration | derived: `LAP_FRAMES / FRAME_RATE` |
| `EASE_AMPLITUDE` | 0.5 | — | Frame_Remap ease strength | design default, user to confirm |
| `SHOT_LENGTH_MIN` | 60 | frames | Minimum shot length | requirement |
| `SHOT_LENGTH_MAX` | 600 | frames | Maximum shot length | requirement |
| `SHOT_LENGTH_DEFAULT` | 240 | frames | Default shot length | requirement |
| `ROAD_POINTS_MIN` | 3 | points | Minimum Road control points | requirement |
| `ROAD_POINTS_MAX` | 100 | points | Maximum Road control points | requirement (arc-table accuracy, not KI-11) |
| `DEFAULT_ROAD_POINT_COUNT` | 12 | points | Default Road point count | design default ("about 12") |
| `DEFAULT_ROAD_LENGTH_M` | 120 | m | Target default Road length | design default ("about 120"); actual length is computed from the points, not fixed |
| `SUBJECT_CENTRE_HEIGHT` | 0.7 | m | Car entity origin height above ground / Road y | design default |
| car half-extent x | 0.9 | m | Fill_Fraction box | design default |
| car half-extent y | 0.7 | m | Fill_Fraction box | design default |
| car half-extent z | 2.2 | m | Fill_Fraction box | design default |
| car `forwardAxis` | `'+Z'` | — | Entity declaration | design default |
| car `upAxis` | `'+Y'` | — | Entity declaration | design default |
| camera `forwardAxis` | `'-Z'` | — | Entity declaration (Three.js convention) | fixed by Three.js convention |
| camera `upAxis` | `'+Y'` | — | Entity declaration | fixed by Three.js convention |
| `SUBJECT_ENTITY_ID` | `'subject'` | — | Fixed entity id | design default |
| `CAMERA_IDS` | `['cam-1' .. 'cam-6']` | — | Fixed entity ids | design default |
| `MAX_CAMERAS` | 6 | — | Coverage_Grid limit | requirement |
| `LENS_PRESETS_MM` | `[24, 35, 50, 85]` | mm | Lens presets | requirement |
| `LENS_ZOOM_MIN_MM` | 24 | mm | Shortest lens the zoom reaches | requirement |
| `LENS_ZOOM_MAX_MM` | 85 | mm | Longest lens the zoom reaches | requirement |
| `LENS_WHEEL_STEP_RATIO` | 1.05 | — | Lens change per wheel event (5 percent) | design default |
| `LENS_KEY_STEP_RATIO` | 1.1 | — | Lens change per + or - key press (10 percent) | design default |
| `SENSOR_WIDTH_MM` | 36 | mm | Sensor width | requirement |
| `SENSOR_HEIGHT_MM` | 20.25 | mm | Sensor height | derived: `SENSOR_WIDTH_MM * 9/16` |
| `ASPECT_RATIO` | 16/9 | — | Frame aspect | requirement |
| `FILM_GAUGE` | 36 | mm | Three.js `filmGauge` | requirement |
| `CAMERA_RADIUS_MIN` | 3 | m | Minimum Horizontal_Distance | design default, user to confirm (car half-length 2.2 m) |
| `CAMERA_RADIUS_MAX` | 60 | m | Maximum Horizontal_Distance | design default, user to confirm |
| `CAMERA_HEIGHT_MIN` | -0.5 | m, relative to subject centre | Minimum camera height | design default, user to confirm; keeps the car's 0.2 m ground clearance |
| `CAMERA_HEIGHT_MAX` | 40 | m, relative to subject centre | Maximum camera height | design default, user to confirm |
| `ORBIT_SWEEP_DEG` | 180 | degrees | Orbit shot sweep over the whole shot | design default |
| `PUSH_IN_END_RATIO` | 0.4 | — | Push-in end offset scale | design default |
| `CRANE_RISE_M` | 6 | m | Crane rise | design default |
| `PLACEHOLDER_PATH` | `{ points: [(0,0,0), (1,0,0)], closed: false }` | — | Path for scenes with no rail camera | design default |
| `NEAR_EPSILON` | e.g. `1e-6` | m | In-front-of-camera test | design default |
| `ANGLE_LOW_MAX_DEG` | -10 | degrees | Low/eye-level boundary | requirement |
| `ANGLE_HIGH_MIN_DEG` | 10 | degrees | Eye-level/high boundary (exclusive lower) | requirement |
| `ANGLE_OVERHEAD_MIN_DEG` | 60 | degrees | High/overhead boundary (exclusive lower) | requirement |
| `FILL_WIDE_MAX_PERCENT` | 35 | percent | Wide/medium boundary | requirement |
| `FILL_CLOSEUP_MIN_PERCENT` | 70 | percent | Medium/close-up boundary | requirement |
| `PLAYBACK_RATE_GRID` | 10 | Hz | Coverage_Grid refresh while playing | requirement |
| `PLAYBACK_MAX_CATCHUP_FRAMES` | 5 | frames | Playback accumulator cap | design default |
| `FRAME_INTERVAL_MS` | 33.333... | ms | Display frame interval | derived: `1000 / FRAME_RATE` |
| `STRIP_PICTURE_COUNT` | 6 | — | Shot_Strip picture count | requirement |
| `TILE_SIZE_PX` | e.g. 160×90 | px | Coverage_Grid tile size | design default |
| `THUMBNAIL_SIZE_PX` | e.g. 96×54 | px | Shot_Strip thumbnail size | design default |
| `DEVICE_PIXEL_RATIO_CAP` | 2 | — | Renderer DPR cap | design default |
| `CONTRAST_MIN_RATIO` | 4.5 | — | Accessibility floor | requirement |
| `STORAGE_KEY_PREFIX` | `'shot-rail:'` | — | localStorage namespace | design default |
| `STORAGE_KEYS` | `hintSeenAngle`, `hintSeenMove`, `thirdsGuideOn`, `safeAreaGuideOn` | — | Stored settings | requirement |
| `S5_CAMERA_COUNT` | 6 | — | Spike S5 scenario size | requirement |
| `S5_TARGET_MS` | 100 | ms | Spike S5 printed target (not asserted) | requirement; machine-dependent |
| `VITE_BASE` | `'/PathKit/shot-rail/'` | — | Vite `base` | requirement |
| `ROAD_DRAW_SAMPLES` | e.g. 200 | — | Points sampled along the curve for drawing the Road mesh | design default |

**PathKit-owned values the app depends on but does not define** (not duplicated into `constants.ts`; referenced by comment where used): arc-length table entry count 1024 (`arclength.ts`); vertical-aim threshold `cos(3°)` (`VERTICAL_COS`, `bake.ts`, not exported — the app cannot read this value and must not hard-code an assumed one, only rely on the *behaviour* it causes, surfaced as the `aim-vertical` finding); `motionLinter`'s speed-spike multiplier of 3 (`linter.ts`); `motionLinter`'s default roll threshold of 15 degrees per frame (`LinterOptions.rollThresholdDegPerFrame`, used by passing no option, since the app has no stated need to override it — this is PathKit's default, not an app constant, and must not be redefined in `constants.ts` under a similar name that could drift from PathKit's actual default).

## Restyle: interface pass and the Spark car

Source: `restyle-brief.md` (FINAL for the design, 2026-12-01, amendments A1 to A17) and the pictures in `restyle/`. Requirements covered: 3.1, 3.19, 3.20, 5.6, 6.5, 7.4, 8.16, 11.7, 11.12, 12.7, 17.3 to 17.18, 18.1, 18.2, 19.2. The pictures are illustrative; every number in them that is not a constant is a sample. Where this section differs from a picture, this section wins and the difference is listed in "Choices that go beyond the brief".

### R0. Scope and rules (brief section 1)

- Files that may change: `apps/shot-rail/index.html`, `src/main.ts` (wiring only: container ids, new callbacks), `src/view/*.ts` and `test/view/*.ts`. Nothing under `src/logic/` changes, not even `constants.ts` (`CAR_HALF_EXTENT_X/Y/Z`, `SUBJECT_CENTRE_HEIGHT`, `TILE_SIZE_PX`, `THUMBNAIL_SIZE_PX` stay as they are). Every new rule is pure and lives in `src/view/` with a test in `test/view/`.
- Existing tests: every `test/logic/` test stays as it is. A `test/view/` test changes only where this section changes the wording or the format it checks (the frame-counter text, the palette pairs and the readout labels). Those test edits are listed in R12 and use new hand-written values.
- No new dependency, no font file, no image or icon from outside the repository. Icons are inline SVG drawn in code (`src/view/icons.ts`, R9). The system font stack stays.
- Per-frame paths keep Requirement 11.11: the Timeline, Readout and Coverage_Grid update with strings built once per shot, and nothing is created per frame.
- The sizes below are CSS px. Widths below 1280 and heights below 640 are out of scope; the page may scroll there.

### R1. Colour tokens and the palette module (Requirements 17.12, 17.13, 19.2)

`src/view/palette.ts` stays pure (no DOM, no Three.js, no imports) and keeps its existing export names where the role is the same, so importing files keep compiling; only the values change. New tokens are added.

| Token | Value | `palette.ts` export | CSS variable in `index.html` |
| --- | --- | --- | --- |
| page | `#0e0f11` | `PAGE_BACKGROUND` | `--page-bg` |
| panel | `#17181a` | `PANEL_BACKGROUND` | `--panel-bg` |
| view (the 3D views) | `#1d1f21` | `VIEW_BACKGROUND` | `--view-bg` |
| control | `#232527` | `CONTROL_BACKGROUND` | `--control-bg` |
| line | `#303235` | `BORDER` | `--border` |
| strong (input and off-square borders) | `#6b6e73` | `CONTROL_BORDER` | `--control-border` |
| text | `#f2f2f1` | `TEXT` | `--text` |
| muted | `#b0b2b5` | `TEXT_MUTED` | `--text-muted` |
| accent (lines, rings, markers) | `#ff8a1f` | `ACCENT` (new) | `--accent` |
| gradient stops | `#ffa62e`, `#ff7a0d`, `#f26200` | `ACCENT_GRADIENT_START`, `_MID`, `_END` (new) | `--accent-gradient: linear-gradient(145deg, #ffa62e 0%, #ff7a0d 55%, #f26200 100%)` |
| accent text | `#ffa24d` | `ACCENT_TEXT` (new) | `--accent-text` |
| text and icons on orange | `#240d00` | `TEXT_ON_ACCENT` (new) | `--on-accent` |
| warning (pink-red) | `#ff5c7a` | `WARNING` | `--warning` |
| selected tint | accent 18 percent over panel = `#412d1b` | `SELECTED_TINT` (new, `mixHex(PANEL_BACKGROUND, ACCENT, 0.18)`) | `--selected-tint: color-mix(in srgb, var(--accent) 18%, var(--panel-bg))` |
| caption background | page at 88 percent | `CAPTION_BACKGROUND` (= page) | `--caption-bg: color-mix(in srgb, var(--page-bg) 88%, transparent)` |
| focus ring | `text`, 2 px, offset 2 px | `FOCUS_RING` (= `TEXT`) | `--focus` (the existing `:focus-visible` rule keeps `outline: 2px solid var(--focus); outline-offset: 2px`) |
| glow | `0 6px 16px rgba(255,122,20,.30)` plus `inset 0 1px 0 rgba(255,255,255,.35)` | CSS only | `--glow` |

Warning is used only for the Motion_Check_Button, the finding diamonds and the warning rows of the popover, always with a text label. The old amber `#ffb000` and the teal `#2ee6c4` are gone: `WARNING`, `FOCUS_RING` and `MAIN_CAMERA` take the new values. `CAR_BODY`, `CAR_CABIN`, `CAR_WHEEL`, `CAR_FRONT_BAR` are deleted at the end of group 9 and `FINDING_MARK` at the end of group 5, when the last file that imports them stops doing so (so every group builds); the legacy exports below cover the literals that no file imports.

Stage tokens (the five 3D views, R8): `STAGE_BACKGROUND` = view; `GRID_LINE` = line; `GRID_CENTRE_LINE` = strong; `ROAD` `#323436` = `mixHex(VIEW, TEXT, 0.10)`; `ROAD_CENTRE_LINE` `#a1a2a2` = `mixHex(VIEW, TEXT, 0.62)`; `MAIN_CAMERA` = accent (with a page-colour ring); `OTHER_CAMERA` = muted; `CAR_MARKER` (new) = text; `RAIL` stays `#6fa8ff` (the brief gives no rail colour). The stage colours are their own constants (blue stage #12213a, grid #223a5e and #4a6a9a, road #4a5a7a, road centre line #d5dae3); they are no longer aliases of the interface colours. Because Three.js takes numbers, `palette.ts` also exports `hexNumber(css: string): number` and the stage tokens in number form (`STAGE_BACKGROUND_HEX` and so on).

Two pure helpers in `palette.ts`: `mixHex(from, to, fraction)` (per channel `Math.round(from + (to - from) * fraction)`, lower-case `#rrggbb`) and `hexNumber`. Both throw an `Error` naming the value for anything that is not `#rrggbb` or a fraction outside 0 to 1.

Contrast pairs (Requirement 17.13; the ratios are the brief's, computed 1 December 2026):

- `TEXT_PAIRS` (each at least 4.5): text on panel 15.86, page 17.12, control 13.73, view 14.76; muted on panel 8.36, page 9.02, view 7.78, control 7.24; accent text on panel 8.91 and on the selected tint 6.51; text on accent at the start, mid and end gradient stops 9.49, 7.10 and 5.76; warning on panel 5.98 and on page 6.45.
- `NON_TEXT_PAIRS` (each at least 3): accent on panel 7.54, strong on panel 3.47, strong on control 3.01, the orange fill (`ACCENT_GRADIENT_MID`) on panel 6.80, the focus ring (`TEXT`) on panel 15.86.
- The old pair lists are replaced by these; `NON_TEXT_CONTRAST_MIN = 3` stays. Extra pairs may be added if they pass.

How `index.html` and `palette.ts` stay equal: the existing `test/view/palette.test.ts` already does this and is extended, not duplicated. It (1) compares the `:root` colour variables of `index.html` with the palette through a hand table: the table gains `--accent`, `--accent-text`, `--on-accent` and the three gradient stops, and `--accent-gradient` is checked for `145deg`, the three stops in order and 55 percent; and (2) scans `index.html` and every `src/view/*.ts` file except `palette.ts` for a `0x` six-digit colour or a quoted `#rrggbb` and fails when its value is not one of the palette's string exports. That second test passes a view that keeps its own copy of a palette colour, so it proves "no stray colour", not "no copy". One change: it must also skip `car-profile.ts` (the car colours are data there, and the two shading colours `#1b2136` and `#fff1dc` live in `car-profile.ts` too, so `car-shading.ts` has no literal). `index.html` ids must not look like a colour (`#` followed by six hex letters, such as `#decade`).

Because group 1 changes the palette values while five view files still hold the old colours as literals (R8 lists them), group 1 keeps the old values as legacy exports in `palette.ts` (`LEGACY_VIEW_BACKGROUND` `#20242a`, `LEGACY_GRID_CENTRE_LINE` `#8a93a0`, `LEGACY_GRID_LINE` `#4a515c`, `LEGACY_MAIN_CAMERA` `#2ee6c4`, `LEGACY_PAGE_BACKGROUND` `#14171b`, `LEGACY_TEXT` `#f2f2f2`, `LEGACY_OTHER_CAMERA` `#e8e8e8`, `LEGACY_ROAD` `#3a3f47`, `LEGACY_ROAD_CENTRE_LINE` `#d8d8d8`, `LEGACY_CAR_BODY` `#c0392b`, `LEGACY_CAR_CABIN` `#34495e`, `LEGACY_CAR_WHEEL` `#111111`, `LEGACY_CAR_FRONT_BAR` `#f1c40f`; `#c0392b` also covers `MARK_COLOUR` in `timeline.ts` and `#6fa8ff` stays as `RAIL`). Each legacy export is deleted in the group that removes its last user (group 5 for the timeline mark, group 8 for the stage colours and messages, group 9 for the car), so `npm.cmd test` passes after every group. None of the legacy exports is in `TEXT_PAIRS` or `NON_TEXT_PAIRS`.

### R2. Layout (Requirement 17.11)

Three columns in `#app`: `grid-template-columns: 244px var(--centre-w) 280px`, `gap: 12px`, `padding: 12px`, `justify-content: center`, height `max(100vh, 640px)`. The left rail (Controls) and the right rail are full height (616 at 640) and have `overflow-y: auto` as a fallback (never `overflow: hidden`, which the stylesheet check forbids). Panels: `--panel-bg`, 1 px `--border`, radius 12, padding 12.

The centre column holds, top to bottom: the main view; the Timeline panel (12 px below it); the Status_Block (10 px below the Timeline). The main view is a wrapper `#stage-frame` (`position: relative; width: var(--main-w); height: var(--main-h)`, radius 12, a 2 px `--accent` border inside that box) that holds `#stage` (filled by `createMainView`, which calls `container.replaceChildren(canvas)` and so would remove any overlay placed inside `#stage`), the caption pill and the first-time hint strip (both siblings of `#stage`, absolutely positioned). `#stage` keeps `tabindex="0"`, its `role` and its `title`, so `hints.ts` (which returns focus to `#stage`) and the guides overlay (appended inside `#stage`) work as today. The canvas has `border-radius: 10px` (a canvas is clipped by its own radius, so no `overflow` rule is needed).

The sizing is one pure function in `src/view/layout-rules.ts` (the file that already holds `TERM_BINDINGS`; its existing exports and tests are untouched):

```ts
export interface LayoutSizes {
  centreWidth: number;     // width of the centre column, the main view, the Timeline and the Status_Block
  mainWidth: number;
  mainHeight: number;     // floor(mainWidth * 9 / 16), except when capped (below)
  filmstripHeight: number; // 54 to 70
  timelineHeight: number;  // filmstripHeight + 42
}
export function computeLayoutSizes(viewportWidth: number, viewportHeight: number): LayoutSizes;
```

Named constants in the same file: `PAGE_MARGIN_PX` 12, `GAP_PX` 12, `LEFT_RAIL_WIDTH_PX` 244, `RIGHT_RAIL_WIDTH_PX` 280, `SIDE_RESERVED_PX` 572 (2 x 12 margin + 244 + 280 + 2 x 12 gaps), `MIN_VIEWPORT_WIDTH_PX` 1280, `MIN_VIEWPORT_HEIGHT_PX` 640, `FILMSTRIP_MIN_PX` 54, `FILMSTRIP_MAX_PX` 70, `TIMELINE_CHROME_PX` 42, `STATUS_GAP_PX` 10, `STATUS_BLOCK_HEIGHT_PX` 52.

Rule, in order:

1. A width or height that is not a finite number throws an `Error` naming the value. Fractions are floored.
2. Clamp: `W = max(floor(viewportWidth), 1280)`, `H = max(floor(viewportHeight), 640)`. Below the minimum the function behaves as at the minimum (the page scrolls).
3. `column = H - 24` (616 at 640). `maxMainHeight = column - 12 - (54 + 42) - 10 - 52` (446 at 640): the biggest main view that still leaves the smallest Timeline and the Status_Block.
4. `mainWidth = W - 572`; `mainHeight = floor(mainWidth * 9 / 16)`. If `mainHeight > maxMainHeight` (a wide window): `mainHeight = maxMainHeight` and `mainWidth = round(maxMainHeight * 16 / 9)`. `centreWidth = mainWidth` (the grid is centred, so extra width becomes side margin).
5. `filmstripHeight = clamp(column - mainHeight - 12 - 42 - 10 - 52, 54, 70)`; `timelineHeight = filmstripHeight + 42`. This is the brief's `max(54, min(70, 628 - (12 + mainHeight + 12) - 42 - 10 - 52))`.

Hand-computed test table (`test/view/layout-rules.test.ts`): 1366 x 640 gives 794, 446, 54, 96; 1280 x 640 gives 708, 398, 70, 112; 1340 x 640 gives 768, 432, 68, 110; 1336 x 640 gives 764, 429, 70, 112 (the filmstrip reaches 70 at the 71 px value); 1920 x 1080 gives 1348, 758, 70, 112; 2560 x 640 gives 793, 446, 54, 96 (capped); 1000 x 500 equals the 1280 x 640 row (clamped); 1366.9 x 640.4 equals the 1366 row (floored). `NaN`, `Infinity` and `'x'` throw naming the value. Source line it should catch: use `Math.round` instead of `Math.floor` for `mainHeight` (1366 then gives 447 instead of 446), or drop the clamp to 70 (1280 then gives 102 instead of 70).

`src/view/layout.ts` gains `applySizes()`: it calls `computeLayoutSizes(window.innerWidth, window.innerHeight)` and writes `--centre-w`, `--main-w`, `--main-h`, `--filmstrip-h` and `--timeline-h` with `document.documentElement.style.setProperty`, once at start and on `resize` (coalesced into one `requestAnimationFrame`; this is not a per-frame path). The same callback also updates the small-window notice (below).

Small-window notice (Requirement 17.19, added 1 December). The app is made for a desktop window of at least 1280 x 640. A pure function in `layout-rules.ts`, `windowSizeNotice(width, height): string | null`, uses `MIN_VIEWPORT_WIDTH_PX` (1280) and a new constant `NOTICE_MIN_HEIGHT_PX` (600) next to the other layout minimums; `MIN_VIEWPORT_HEIGHT_PX` stays 640 for the sizing above. Both sizes are floored. It returns `null` when width is 1280 or more and height is 600 or more, and otherwise the sentence `This app works best in a desktop window of 1280 x 640 or larger. Your window is W x H. Make the window larger, or zoom the page out (Ctrl and minus).`, with the real floored size (the "1280 x 640" comes from the two layout minimums). A size that is not a finite number throws an `Error` naming the value. Hand-written rows (`test/view/layout-rules.test.ts`): 1280 x 600 `null`; 1366 x 645 `null`; 1279 x 700 the text containing `1279 x 700`; 1350 x 599 the text (containing `1350 x 599`); 1093 x 590 the text (containing `1093 x 590`); 1366.9 x 640.4 `null`; `NaN` and `Infinity` throw naming the value. The trigger is 600 on purpose: between 600 and 639 px high the layout still works but the page scrolls slightly, and no notice is shown. The element is `#window-notice`, a strip fixed at the top of the window (`position: fixed; top: 0; left: 0; right: 0`, above the page, one line that may wrap, `--panel-bg` with a 1 px `--accent` border, `role="status"`) holding the sentence and a Dismiss `<button>` (accessible name "Dismiss", `title` "Dismiss this notice. It stays hidden until the page is reloaded."). It is `hidden` when the function returns `null`; being fixed, it never moves the layout (it covers the top of the page instead). `layout.ts` writes the text only when it changes (so `role="status"` announces once per change, not per resize event), and once Dismiss is pressed it keeps the strip hidden for the rest of the page's life (a module variable; nothing is stored). The CSS declares the 1366 values as defaults. The views that already follow their box (`ResizeObserver` in `main-view.ts`, `guides-view.ts`) need no change; the main view's canvas buffer is sized from `clientWidth`, so the 2 px border costs 4 px of width and the picture stays 16:9 to within 1 px.

The right rail is a flex column: Camera views (natural height, 283), Stage_Overview (`flex: 1 1 0`, `min-height: 96px`, takes the rest, 159), Readout (natural height, 150). The left rail has 1 px spare at 640 in Angle mode, so no row, gap or border may be added to it; the User checks this in a browser.

### R3. Left rail (brief sections 4 and 5)

Order and gaps: header "Controls"; Sample shot (label and select, `#samples-box`); the mode control; Cameras; Placement of the main camera; Lens; Thirds and Safe area; the dock pushed to the bottom with `margin-top: auto`. The rail is a flex column with `gap: 6px` between its eight items (the brief says 7; see the height budget below).

Height budget at 640 (Angle mode): the rail's inner height is 616 - 2 (border) - 24 (padding) = 590. The brief leaves 1 px spare with a 7 px gap and a 20 px slider. This design changes two things: the slider box is 24 px (+4) and the gap is 6 px (-1 on each of the 7 gaps between 8 items, -7). Net -3, so the spare becomes 1 + 7 - 4 = 4 px. The brief gives no item heights, so this is arithmetic on the brief's own figure and not a measurement; if the flex `gap` really applies to only 6 gaps the spare is 3 px, and it stays above 0 for any count of 4 or more. The User checks the rail at 640 in a browser (group 3). Move mode has fewer items and needs no check. In Move mode the order is: mode control; the line "Main camera: cam-1"; Shot type; Shot length; Thirds and Safe area; the dock. `mode-panels-rules.ts` (`isPanelVisible`) still decides which panel shows in which mode and keeps its table test; panels are hidden with the `hidden` attribute and the DOM is kept.

Section headers: 12 px, uppercase, weight 600, letter-spacing .08em, `--text-muted`. Body text 14 px. Select and number fields: height 32, radius 8, `--control-bg`, 1 px `--control-border`, numbers right-aligned, field width 96.

| Component | Element and state | Look |
| --- | --- | --- |
| Mode control | two `<button aria-pressed>` (existing) in a `role="group"` container; each shows its key (A, M) in a chip | container `--view-bg`, 1 px `--border`, radius 14, padding 4; buttons 34 high, radius 10; active: `--accent-gradient`, `--on-accent` text, weight 700, `--glow`; inactive: no fill, muted |
| Lens presets | four `<button aria-pressed>` squares in a container like the mode control (gap 6); replace the `#lens` select; `presetOf(mm)` from `lens-zoom.ts` sets which square is pressed; none is pressed while the lens is between presets, and the Lens header then shows "Custom · 42 mm" | inactive: `--control-bg`, muted; active: gradient, `--on-accent`, 700 |
| Lens slider | the existing native `<input type="range" id="lens-slider">`, `accent-color: var(--accent)`, `height: 24px` and the full rail width, under the squares (24 px instead of the brief's 20, Requirement 17.14; see the rail height below). Its visible label and the "35 mm" value text of today's `controls.ts` go: the label becomes visually hidden (accessible name "Lens zoom (+ / -)", tooltip as today) and the value moves into the Lens header ("Custom · 42 mm" between presets) | native thumb, no custom thumb |
| Shot type (Move mode) | 2 x 2 grid of the same square buttons (Push-in, Orbit, Tracking, Crane), `aria-pressed`; replaces the Shot_Type select; the S key cycles through the same handler as today | same as the lens squares |
| Shot length (Move mode) | label "Frames" and a number field; below it one 13 px muted line from a new pure `shotLengthHelpText(frames)` in `controls-rules.ts`: `Whole number from 60 to 600. 240 frames last 8 s.` The seconds are `frames / 30`, shown with up to two decimals and no trailing zeros ("8 s", "3.33 s", "2 s"); an invalid or empty field keeps the last valid value. The wording of the existing refusal messages does not change | 13 px muted |
| Thirds and Safe area | `createGuideToggle(parent, id, labelText, tooltip, keyText?)` keeps returning an `<input type="checkbox">`, so `guides-view.ts` and its `change` handlers stay as they are; the new optional `keyText` adds the key chip after the label, and the tooltip always ends with the key ("Thirds guide (T)"). The input is `appearance: none`, 32 x 32, radius 10, inside a wrapper `<span>` that also holds an `aria-hidden` check SVG (pointer events off). On: gradient fill, dark check, stroke 2.4. Off: `--control-bg`, 1 px `--control-border`, no check (an empty rounded square; changed in task 57, it was first a muted check with stroke 1.75). The check mark is drawn only when the box is ticked, so the state does not depend on colour alone. The label and a key chip (T, G) follow; 16 px between the two groups | the on state is the checkbox's own `checked`, announced natively |
| Camera chips | a grid of 3 columns (gap 6 and 4) of 6 slots, rebuilt in place by `show(settings)`: chip = a `<button aria-pressed>` showing the id only, 32 high, radius 8, `--control-bg`, 1 px `--border`; a non-main chip also has a 24 px wide remove `<button>` with the x icon, `aria-label` and `title` "Remove cam-2" (no key); the Add chip has a dashed 1 px `--control-border` outline and the plus icon, and calls the same handler as the Add camera tile (R6); empty slots are dashed `--border` divs with `aria-hidden` | active chip (the Main_Camera): `--selected-tint` fill, 1 px `--accent` border, `--accent-text`, weight 600 (not a filled orange, Requirement 17.15) |
| Placement | header "Placement of cam-1"; three rows (Bearing (°), Height (m), Distance (m)) with three sliders (input type=range) in place of the number inputs: label (58 px, no wrap), slider (the rest of the row, 24 px high, orange accent-color), value text (46 px, right-aligned); the row stays 32 px high. Pure rules in controls-rules.ts: PLACEMENT_SLIDERS, placementValueText, placementSpokenText, snapPlacementValue. checkPlacementValue stays (it is no longer called by the panel) | |

Keys (Requirement 18.2, which now says "where there is room"). The real keys today, from `logic/key-map.ts` and `controls-rules.ts`: A and M (modes), 1 to 6 (select a camera), L (cycle lens), + and - (zoom, `=` is an alias of +), S (cycle shot type), T and G (guides), C (capture), ? (About), Space, Left and Right (transport). The Sample shot select has no key in the key map. The number fields have no key either: `FIELD_KEY_HINT` is the text `(Up/Down)`, the arrow keys that step a focused number field natively.

- Chips with room: A and M on the mode buttons; `C` and `?` on the dock; in each section header, at the right end, so no row grows: Cameras `1 to 6`, Lens `L` and `+ -`, Shot type `S`; and `T` and `G` after the two check labels (6 px between square and label, chips 14 px wide, about 212 px of the 218 px available).
- If the Thirds and Safe area row does not fit in the real browser, the User says so and the call to `createGuideToggle` drops its `keyText` argument; the two keys stay in the tooltip and the Hint line, which is what Requirement 18.2 allows.
- No room, so tooltip and Hint line only (the Hint line copies the tooltip): the Sample shot select and the three placement sliders (Bearing, Height, Distance) and the Frames number field. A new pure `withKeyHint(tooltip, hint)` in `controls-rules.ts` joins them: `withKeyHint('Bearing: the direction the camera stands, measured from north.', '(Up/Down)')` gives `Bearing: the direction the camera stands, measured from north. (Up/Down)`, and an empty hint gives the tooltip unchanged. The Sample shot select uses the same `(Up/Down)` text (the arrow keys change a focused select natively). The slider tooltips end with `(Arrow keys)`.

Files that change: `index.html` (rail structure and CSS), `controls.ts` and `controls-rules.ts` (DOM and the new pure text), `guides-view.ts` (`createGuideToggle` markup only), `layout-rules.ts` (`TERM_BINDINGS` element id `lens` becomes the id of the preset group), `main.ts` (the lens select is gone: `applyMainLens` sets the pressed square instead of `lensSelect.value`; `LENS_TERMS` lines go to each square's `title`; `presetOf` and `customOption` logic is replaced by the "Custom" text), `icons.ts` (x, plus, check).

### R4. The dock: Capture and About (Requirement 17.3)

At the bottom of the left rail: two real `<button>` elements, 22 px apart, each a column of a 44 px disc and its label. `#capture-button` and `#about-button` keep their ids, so `main.ts` wiring and the C and ? keys are unchanged.

- Capture: disc with `--accent-gradient`, `--on-accent` capture icon (four corner brackets and a centre dot, stroke 1.6), `box-shadow: 0 0 0 3px var(--panel-bg), 0 0 0 4.5px rgba(255,138,31,.7), var(--glow)` (a 3 px gap in the panel colour, then a 1.5 px accent ring at 70 percent). Label "Capture" in `--accent-text`, weight 600, then a key chip `C`. The tooltip is the existing Capture tooltip.
- About: disc `--control-bg`, 1 px `--border`, text-colour info icon (a circle with an "i"), label "About" in muted and a `?` chip. `aria-haspopup="dialog"` stays. It replaces the old "?" text button; its accessible name is "About" and its tooltip is the existing About tooltip.
- The focus ring goes round the whole button (disc and label).

### R5. Timeline (Requirements 11.7, 11.12, 12.7, 17.16)

`timeline.ts` keeps its API (`createTimeline`, `frame`, `seekTo`, `togglePlay`, `setShot` and the rest) and its playback logic; only its DOM and texts change. The Timeline panel is `height: var(--timeline-h)` with `padding: 12px 12px 6px`, so border 2 + 12 + filmstrip + 22 (ruler) + 6 = filmstrip + 42. It is a grid of the transport (132 px) and the track, 12 px apart, so the track is `centreWidth - 170` wide (624 at 1366). The `<h2>Timeline</h2>` heading becomes an `aria-label` on the section.

Transport: three buttons, no capsule. Step back: 34 px circle, 1 px `--control-border`, no fill. Play: 46 px circle, `--control-bg`, 1 px `--text`, then a 3 px `--panel-bg` gap and a 1 px `--border` ring (`box-shadow: 0 0 0 3px var(--panel-bg), 0 0 0 4px var(--border)`). Step forward: 34 px. Icons 16 px (play 20). The play button swaps its icon between play and pause (only when `state.playing` changes). Under the buttons, the time readout pill: 12 px, muted, 1 px `--border`, radius 999, `font-variant-numeric: tabular-nums`.

Step back and step forward are new controls: they call the same function as the Left and Right keys (`seekNow(frame - 1)` and `seekNow(frame + 1)`, clamped by `seekPlayback`), so they pause and never start playback (Requirement 11.14). Names are in R9.

Texts (Requirement 17.16), built once per shot in `timeline-rules.ts`: `buildTimeTexts(shotLengthFrames)` replaces `buildFrameCounterTexts` and returns two arrays indexed by frame: `readout[f]` = `"96 / 239 · 3.20 s"` (frame, slash, last frame, a middle dot U+00B7, `frameToSeconds(f, 30).toFixed(2)`, " s") and `pill[f]` = `"Frame 96 · 3.20 s"`. The playhead pill, the hover pill and the readout read from these arrays, so nothing is built per frame. The ruler labels ("0 s", "2 s") and the Shot_Length line keep their own format (Requirement 17.16).

Filmstrip (Requirement 12 merged into the Timeline; `shot-strip.ts` is re-housed, not rewritten):

- A grid of 6 pictures, 2 px gaps, height `--filmstrip-h`; outer radius 10 on the first and last picture only (each `<canvas>` carries its own radius; no `overflow` rule). Frames are `stripFrames(shotLength)` from `logic/strip-frames.ts` (0, 48, 96, 143, 191, 239 for 240), that is `round(k * last / 5)`. Each picture position contains its frame's fraction `f / last` (picture k covers k/6 to (k+1)/6 and its frame sits at k/5), so the playhead never sits over the wrong picture.
- Each picture is still a `<button aria-label="Go to frame 143">` (Tab, Enter and Space, Requirement 12.4) holding a canvas and a frame-number chip in its bottom-left corner: 12 px, `--caption-bg`, radius 4, 5 px side padding, text `stripChipText(frame)` = the number only (new in `shot-strip-rules.ts`; `stripLabel` stays for the accessible text).
- One scrub control: a native `<input type="range" id="timeline-scrub">` (min 0, max last, step 1) laid over the whole filmstrip, `appearance: none`, transparent, thumb 1 px wide and transparent (`::-webkit-slider-thumb`, `::-moz-range-thumb`), so keyboard (Left, Right, Home, End), screen reader and focus work as today. Its label is "Scrub" and `aria-valuetext` is the pill text. It keeps its `:focus-visible` ring. It has `pointer-events: none`.
- Pointer: the filmstrip container handles `pointerdown`, `pointermove`, `pointerup` with `setPointerCapture`. Movement over 4 px after `pointerdown` is a drag: the scrub value is `fraction x last` and goes through the same path as the slider's `input` event (`scrubToFrame`, then `seekNow`). A press and release without that movement is a click on a picture button and seeks to that picture's frame. The click after a drag is cancelled with a capture-phase click listener.
- Picture size: a new pure `coverRenderSize(boxWidth, boxHeight, dprCap)` in `src/view/cover-size-rules.ts` returns the smallest 16:9 integer size that covers the box: `w = ceil(max(boxWidth, boxHeight * 16 / 9))`, `h = ceil(w * 9 / 16)`, each times `min(devicePixelRatio, dprCap)`. The canvas is shown with `object-fit: cover`. Test rows: (102, 54) gives 102 x 58 at ratio 1; (88, 70) gives 125 x 71; (124, 72) gives 128 x 72. `shot-strip.ts` observes its container with a `ResizeObserver` and redraws with the last arguments of `render`.

Ruler (22 px under the filmstrip): a 5 px tick every 15 frames (half a second) at x = `f / last` of the track width; a label every 60 frames ("0 s", "2 s", "4 s", "6 s", `f / 30 + " s"`), 12 px muted. Pure helpers in `timeline-rules.ts`: `rulerTicks(last)` (frames 0, 15, 30 up to last; `isLabelled` when the frame is a multiple of 60) and `rulerLabelVisible(labelLeft, labelWidth, avoidLeft, avoidWidth, margin)` (false when the label box, widened by 4 px, overlaps the playhead pill box or the hover pill box). The label width is estimated as 6 px per character (measured in a browser: about 5.8), the pill width is the constant `PILL_WIDTH_PX` 128 (a fixed `width` in CSS; the longest text of a 600-frame shot, "Frame 599 · 19.97 s", was measured at 112 px, plus 6 px of padding each side), so no measuring happens per frame. Visibility is written to the DOM only when it changes.

Playhead: a 2 px `--accent` line from 3 px above the filmstrip to the ruler row, a 10 px `--accent` dot with a 2 px `--panel-bg` ring at the top, and the pill below: `--accent-gradient`, `--on-accent`, 12 px, 600, radius 999, text `pill[frame]`. The line and pill move with `transform: translateX(...)` (no layout work per frame); the pill's centre is clamped by a pure `pillCentre(x, pillWidth, trackWidth)` so it stays inside the track.

Hover guide (pointer hover only, never on keyboard focus): on `pointermove` over the filmstrip a 1 px dashed `--text` line and an outlined pill (`--page-bg` fill, 1 px `--control-border`, radius 999) read `pill[scrubToFrame(fraction * last, last)]`; both hide on `pointerleave` and while dragging. Keyboard focus uses the ring on the range input only.

Finding diamonds: for each frame of `findingMarkFrames(findings, last)` (unchanged) a 10 px `--warning` diamond (the diamond icon) on the ruler row at x = `findingMarkFraction`. They are `aria-hidden` and have a `title` "Finding at frame N". The old 3 px bars and `MARK_COLOUR` are removed. The text form `findingMarksSummary` stays in a visually hidden element, so the marks are never the only cue (Requirement 19.4); the full list is in the popover (R6).

### R6. Status_Block and the Motion_Check_Button (Requirements 8.16, 9.x, 17.4)

Status_Block: `#status-block`, `margin-top: 10px`, `height: 52px`, width `centreWidth`, two lines.

- Line 1: left, "Status" (600) then the message in `#status` (`role="status"`, as today); right, the Motion_Check_Button. There is no Undo (the pictures show one; the app has nothing to undo and none is built).
- Line 2: "Hint" (600) and `#term-hint` on one line with an ellipsis (`white-space: nowrap; text-overflow: ellipsis; overflow-x: clip`). The hint has no focusable child, so `clip` hides no focus ring, and no `overflow: hidden` is used (the stylesheet check stays valid).

Hint line rule (Requirements 7.4, 18.1): `layout.ts` copies the `title` of the nearest titled element into `#term-hint` on `focusin` (as today) and now also on `pointerover`; on `focusout` and `pointerout` it shows the title of the focused element, or the placeholder. The same `title` is the tooltip, so name, tooltip and Hint agree. The Camera views tile and icon-only buttons set their `title` from the same pure text function (R7, R9). `hints.ts` (the first-time mode hint) is independent of this: it owns `#mode-hint`, `#mode-hint-text` and `#mode-hint-dismiss`, never writes `#term-hint`, and returns focus to `#stage` when the hint is dismissed, so those ids and `#stage`'s `tabindex` must survive the move (R2). Its dismiss button has no `title` today, so the Hint line shows the placeholder over it and Requirement 18.1 (a tooltip on every control) is not met by it; group 2 adds a `title` to that button in `hints.ts`.

Motion_Check_Button (`motion-check.ts` is rewritten; `motion-check-model.ts` in `src/logic/` is reused unchanged for the rows):

- `<button id="motion-check-button" type="button" aria-expanded="false" aria-controls="motion-check-popover">`, 28 high, radius 8, 1 px `--warning` border, an 8 px warning diamond, the text, a chevron icon (rotated -90 degrees while expanded, no animation).
- Text from a new pure `motionCheckButtonState(findingCount, failed)` in `motion-check-button-rules.ts`: `"Motion check · 2 findings"`, `"Motion check · 1 finding"`, `"Motion check · no findings"` (border `--control-border`, no diamond), and `"Motion check · could not run"` when the rig reports a failure (warning border and diamond; the popover shows the message of Requirement 9.8).
- A visually hidden `role="status"` element carries the same text and is rewritten only when the row signature changes (the rule the old `aria-live` list had), so a re-bake with the same findings announces nothing.

Popover: `<div id="motion-check-popover" role="group" aria-label="Motion check findings" hidden>`, placed in the DOM right after the button so Tab enters it, absolutely positioned above the button (`bottom: calc(100% + 6px)`, right-aligned), 360 wide, `max-height: 220px; overflow-y: auto`, `--panel-bg`, 1 px `--border`, radius 12, padding 8. It lists the rows of `buildMotionCheckRows`: severity text ("Warning" or "Note"), the frame, the wording and the one-line explanation; each row with a frame is a `<button>` that calls `onActivate(frame)` (the Timeline's `seekTo`, which pauses; Requirements 9.3, 9.4). With no findings it shows the Requirement 9.7 row; on failure the Requirement 9.8 row. The old `aria-live` list and its heading are removed. The row-building code keeps the line `label.textContent = row.severityLabel` (the severity-as-text check in `test/view/focus-ring.test.ts` searches `motion-check.ts` for that exact text).

Open and close: click on the button toggles `hidden` and `aria-expanded`; focus stays on the button when it opens. `Esc` (a `keydown` listener on the document while open; it calls `preventDefault` and `stopPropagation`, so `hints.ts`, whose own Escape listener ignores an event that is `defaultPrevented`, does not also dismiss the first-time hint, and the keyboard map never sees the key) closes the popover and moves focus to the button. The About dialog's capture-phase key listener already swallows every key while the dialog is open, so the popover never sees Esc then; it closes when focus leaves it (below). A `pointerdown` outside both the popover and the button closes it; focus returns to the button only when focus was inside the popover (otherwise the click's own target keeps focus). When Tab or Shift+Tab moves focus out of the popover and button (a `focusout` whose `relatedTarget` is outside both), it closes without moving focus. Re-bakes update the rows in place while it is open.

### R7. Right rail (Requirements 7.4, 17.4, 17.18)

Three panels in a flex column (R2).

Camera views: 2 columns, 6 slots, each 72 high, radius 8, 1 px `--border`, gap 6, built in `coverage-grid.ts` (the grid container is `display: grid; grid-template-columns: repeat(2, 1fr)`). A tile is a `<button aria-pressed>` (as today) with a canvas that fills it (`object-fit: cover`, sizes from `coverRenderSize`, which replaces `TILE_SIZE_PX` for drawing; the constant stays as the size before the first layout), and a caption strip along the bottom (`--caption-bg`, 12 px, the id only). The Main tile has a 2 px `--accent` border, a caption on `--selected-tint` at weight 700 (Requirement 17.15) and a "Main" badge at the top right (`--accent-gradient`, `--on-accent`, 12 px, 700, radius 4). The angle and framing words are not in the caption: the tile's `aria-label` is `"cam-1, high angle, medium"` (plus `", main camera"`), its `title` is `"cam-1: High angle · Medium"`, and the Hint line shows that title on hover and focus. Both are rewritten only when the labels change (the rule `lastAngle` and `lastFraming` already follow). After the cameras come the "Add camera" tile (dashed `--control-border`, plus icon and text; same callback as the chip in the left rail, refused with the 6-camera message when full) and empty slots (dashed `--border`, `aria-hidden`). In Move mode the tiles are hidden and `#grid-move-message` shows 'Camera views are shown in Angle mode (key A).'; the Stage_Overview takes the freed height.

Stage_Overview: drawn with the stage tokens (R1). Its box is no longer square (254 wide, about 119 to 159 high), so `stage-overview.ts` stops assuming `OVERVIEW_ASPECT = 1`: on every size change it sets the canvas to `width x height` (times the pixel ratio cap), calls the pure `computeTopDownFraming(points, width / height, ...)` again from the ground points kept from the last `setLayout`, and redraws. The car is a flat marker, not the model: `createSubjectView(roadPoints, { carModel: false })` builds no car mesh but keeps the car group (exposed as `subjectView.car`), and the overview adds a text-colour square on it (a plane 5 percent of the view height, turned to face up). The main camera marker stays the existing cone, in `--accent` with a page-colour outline (a second cone, 1.3 x, in `--page-bg`, drawn just before it); other cameras are `--text-muted`.

Readout (Requirement 17.18; `readout.ts` and `readout-rules.ts` change, `shot-measures.ts` does not): four rows always shown, label muted on the left and value on the right, built from pure text functions:

| Row | Value text | Tooltip (the row's `title`) |
| --- | --- | --- |
| Angle | `angleRowText(label, elevationKey)` = `"High angle · 20.6°"` | the Angle_Label explanation and its cut-off (`angleCutoffText`) |
| Framing | `framingRowText(label, fillKey)` = `"Medium · 56%"` | the Framing_Label explanation and its cut-off |
| Field of view | horizontal field of view, `"54.4°"` | the field-of-view explanation and formula line, then `"Vertical 32.3°."` (rewritten when the lens changes) |
| Distance | the Straight_Line_Distance, `"8.5 m"` | the straight-line distance explanation |

Elevation, fill, the vertical field of view and the horizontal distance no longer have their own rows (the horizontal distance is the Distance field of the main camera). Each value stays focusable (Tab) so the Hint line shows the row's tooltip. The Readout has no "More" button and no body (decision of 1 December): the "commonly said" notes, their sources and the cut-off sentence are in the About_Panel (R7a, Requirements 5.8, 21.9), so the Readout never shows them. The existing per-label update rules (write text only when the label changes) are kept. `readout-empty` stays hidden once the Readout exists.

Right rail without More (the Readout is its four rows, 150 px as in the brief, and nothing else). Camera views are 283 high and the Readout 150; the Stage_Overview takes the rest (`flex: 1 1 0`, never below its 96 px minimum). The rail is the window height minus the 24 px margins, and the two 12 px gaps come off the three panels. At 1366 x 640 and 1280 x 640: 616 - 24 - 283 - 150 = 159 (the brief's number). At 1350 x 752: 728 - 24 - 283 - 150 = 271, 175 px above the minimum, so the rail never scrolls; a taller window gives the Stage_Overview the extra height. (An earlier draft had a More button and an open-by-default rule at 700 px; both are removed, and so is the `onViewportChange` hook in `layout.ts`, which existed only for them.)

### R7a. The About_Panel's notes (Requirements 5.7, 5.8, 21.9; decision of 1 December)

The "Labels" section of the About_Panel (`about-panel-rules.ts`, `about-panel.ts`) already holds the cut-off sentence (`CUTOFF_NOTE` from `term-text.ts`). It now also lists the "commonly said" notes, so the Readout can stay four rows:

- One line for each angle label that has a note (low angle, eye level, high angle), taken from `ANGLE_NOTES` in `src/logic/term-text.ts` (that file is not changed). Each line starts with the label, is marked "Commonly said" (so the app still does not state as fact what an angle does to the viewer, Requirement 5.7), gives the note text, and ends with its sources in readable words, for example "Sources: Reid and Sanders, Bowen and Thompson." A note whose source has no readable name is not shown (a test makes that case impossible).
- A small pure table in `about-panel-rules.ts`, `SOURCE_NAMES`, maps each source id used by a note (`effects-low-angle`, `effects-reid-sanders`, `effects-bowen-thompson`) to its readable name; the names are the author or publisher names written in `docs/sources.md`, copied by hand. A pure function `noteSourcesText(note)` turns a note's `sourceIds` into that text and throws an `Error` naming the id when an id has no name.
- One line for the label without a note: "Overhead: no note, because no usable source was found." The line is built from the labels, so it appears only for an angle label that has no entry in `ANGLE_NOTES`.
- Tests (`test/view/about-panel-rules.test.ts`, hand-written): every source id used by a note in `ANGLE_NOTES` has a name in `SOURCE_NAMES`; the file `docs/sources.md` (read as text, as `palette.test.ts` reads `index.html`) contains each of those ids; each readable name appears in `sources.md` (so a name cannot drift from its source); the three note lines exist, each contains "Commonly said" and none contains a raw source id; the overhead line is exactly the sentence above; `noteSourcesText` throws naming an unknown id. Source line it should catch: delete a name from `SOURCE_NAMES`, or show the id instead of the name.
- `docs/sources.md`: its "Notes shown in the app" table now says the About panel shows the notes (it said the Readout). Its rows keep their ids, claims, sources and dates.
- The About text approved in task 42.3 gains this block; the User approves the new block at the checkpoint of 36.4.6c.

### R8. Stage colours in the five 3D views

The files that hold a colour literal today (read from the code) get their colours from `palette.ts`: `main-view.ts` (`0x20242a`, `0x8a93a0`, `0x4a515c`, and `'#f2f2f2'` in `showMessage`), `coverage-grid.ts` (the same three, `'#4a515c'`, `'#2ee6c4'`, `'#14171b'`, `'#f2f2f2'`), `shot-strip.ts` (the three, `'#4a515c'`, `'#14171b'`, `'#f2f2f2'`), `stage-overview.ts` (`0x20242a`, `0x2ee6c4`, `0xe8e8e8`, `0x6fa8ff`, `'#f2f2f2'`), `subject-view.ts` (`0x3a3f47`, `0xd8d8d8` for the road, and the five car colours that group 9 removes) and `timeline.ts` (`MARK_COLOUR` `'#c0392b'`, removed in group 5). Each replaces its local `BACKGROUND_COLOUR`, `GRID_*_COLOUR`, `ROAD_*`, `TILE_BORDER_*`, `CAPTION_*` and marker constants with the number-form or string exports of R1. `aux-renderer.ts` sets no colour (each view sets its own scene background), so it needs no change; the brief lists it among the five stage users, and it is covered because every scene it renders gets `STAGE_BACKGROUND_HEX` as `scene.background`. `guides-view.ts` keeps its `rgba()` guide lines (they sit on the 3D picture and are not `#rrggbb` literals). The existing stray-colour check in `palette.test.ts` is the proof (R1).

### R9. Icon-only controls (Requirements 18.1, 18.2)

`src/view/icons.ts` (DOM) builds each icon as an inline `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">` with `stroke="currentColor"` and `fill="none"` for line icons, and `fill="currentColor"` for the solid transport glyphs. The path data is plain constants in the file, drawn for this app: play `M8 5L19 12L8 19Z`; pause `M7 5h3.5v14H7z M13.5 5H17v14h-3.5z`; step back `M6 5h2v14H6z M19 5L9 12L19 19Z`; step forward `M16 5h2v14h-2z M5 5L15 12L5 19Z`; x `M6 6L18 18 M18 6L6 18`; plus `M12 5v14 M5 12h14`; chevron `M9 6L15 12L9 18`; check `M5 12.5L10 17.5L19 7`; diamond `M12 3L21 12L12 21L3 12Z`; capture (four corner brackets and a centre dot) and info (a circle, a stem and a dot).

Names, tooltips and keys come from one pure table in `src/view/icon-button-rules.ts`: `iconButtonText(id, playing)` returns `{ name, tooltip }`.

| Control | Accessible name | Tooltip and Hint |
| --- | --- | --- |
| Step back | `Step back (Left arrow)` | the name, then the existing step explanation |
| Play, or Pause while playing | `Play (Space)`, `Pause (Space)` | the name, then the existing play or pause explanation; rewritten only when `playing` changes |
| Step forward | `Step forward (Right arrow)` | the name, then the explanation |
| x on a camera chip | `Remove cam-2` (the id of the chip) | `Remove cam-2` (no key) |

The key text comes from `PRIMARY_KEYS` in `logic/key-map.ts` through a three-row display table in `icon-button-rules.ts` (`' '` is "Space", `'ArrowLeft'` is "Left arrow", `'ArrowRight'` is "Right arrow"; the existing `keyText` in `controls-rules.ts` would print `ArrowLeft`, so it is not used here). A test finds the rows for `toggle-play`, `step-back` and `step-forward` in `PRIMARY_KEYS` and compares the names above; it fails if either side changes. Controls with a visible text label keep the current rule (label, tooltip, key chip where R3 and R4 draw one). The Hint line repeats the tooltip through the hover and focus listeners of R6.

### R10. The Spark car (Requirements 3.1, 3.19, 3.20, 21.1)

Two new pure modules in `src/view/` (no Three.js import) and a rewrite of the car in `subject-view.ts`.

`car-profile.ts` holds the data and the checks:

- Units are metres, y = 0 is the ground, the front is +Z, up is +Y. Colours are `#rrggbb` strings (the file is allowed colour literals).
- Body: the side outline in (z, y): (-2.12,.27) (-2.15,.40) (-2.15,.74) (-2.08,.90) (-1.00,.92) (.90,.92) (1.50,.88) (1.98,.78) (2.14,.64) (2.15,.42) (2.09,.27), closed along y = .27; width 1.72; rounded edge 0.035 (the bevel adds 0.035 to every extent, so the checks use outline + 0.035). Wheel arches: circles of radius 0.42 centred at y .34 and z +1.3 and -1.3, cut into the bottom edge. The circle meets y = .27 at z = centre ± 0.414, so each arch is the arc from (z - .414, .27) over the top (y .76) to (z + .414, .27); `bodyOutlineWithArches(segments)` returns the body polygon with both arcs inserted. `bodyHalfWidthScale(z) = 1 - 0.09 * smoothstep(|z|, 1.3, 2.15)`.
- Cabin: outline (.95,.89) (.30,1.38) (-1.60,1.38) (-2.05,1.05) (-2.08,.89), width 1.6, `cabinWidthScale(y) = 1 - 0.2 * clamp((y - 0.89) / 0.5)`. Roof faces (normal y above 0.7) `#232733`; windows (every other cabin face) `#1b2434`.
- Small parts: an under-body block 1.1 wide and .26 high from z -1.8 to 1.85 (y .01 to .27), door-line bars at z .6 and -.4 on both sides (none over the rear arch), two mirrors, a spoiler lip 1.25 x 0.05 x 0.14 with its top below y 1.4, rear lower trim, a grille 1.0 wide and .17 high on the front. The brief gives no size or colour for the door bars, mirrors, trim and block, so the file names them as constants with a dark colour from the palette family of the tyre (`#15171d`); the values are the builder's choice, checked against `spark-reference.png`, and every one is inside the box (tested).
- Lights lie on the body surface (plates sunk 12 mm into the outline and turned to follow it): headlights `#eaf7ff` 0.40 x 0.06 at x +-0.5 on the sloping nose, outer end turned back about 0.13 rad; fog lights `#ffd9a8` 0.14 x 0.07 at x +-0.58 on the bumper face; tail lights `#ff4b4b` 0.40 x 0.10 at x +-0.48 on the tail; a thin hood line. Their z and y come from the outline (`outlineYAt(z)` and its slope), never from a free number, so a light cannot float; this is what the first prototype got wrong.
- Wheels: radius 0.34, width 0.22, centres x +-0.76 and z +-1.3 (y .34), tyre `#15171d`, side wall `#232731`, rim disc radius .25 `#20232c`, five spokes `#d5d9e2`, hub radius .05; the outer rim face is at |x| .88.
- Body colour `#ff8a4d`.
- Pure functions: `smoothstep`, `clamp01`, `bodyHalfWidthScale`, `cabinWidthScale`, `outlineYAt`, `bodyOutlineWithArches`, `polygonSignedArea`, `segmentsCross`, and `carExtents()`, which returns `{ minX, maxX, minY, maxY, minZ, maxZ }` over every part (outline plus the 0.035 edge, scales applied, wheels at x .76 + .11 + .01, lights, mirrors, spoiler).

Tests (`test/view/car-profile.test.ts`, hand-written values, plain loops): `carExtents()` has `max |x|` at most 0.9, `minY` at least 0, `maxY` at most 1.4 and `max |z|` at most 2.2 (the literals 0.9, 1.4 and 2.2; one separate check that `CAR_HALF_EXTENT_X`, `_Y` and `_Z` equal them); the body outline and the cabin outline have no two non-adjacent edges that cross and a consistent winding; `bodyOutlineWithArches` is a simple polygon and every arch point is inside the original outline and at least 0.1 m below the top edge at its z; both arches lie between the rear and front of the outline; the scale functions give 1 at |z| 1.3 and 0.91 at |z| 2.15, and 1 at y 0.89 and 0.8 at y 1.39; every light's centre is within 12 mm of the outline surface at its z. Source line it should catch: raise the spoiler lip so its top is 1.41, move a wheel to x .80, or put a headlight at a z where `outlineYAt` is 0.1 m lower.

`car-shading.ts` holds the baked shading:

- `srgbToLinear(hex)` and `linearToSrgb` (the standard piecewise curve, the one Three.js uses), `mix`, `smoothstep`.
- `shadeFace(baseLinear, normal, centreHeight)`: light direction (-0.35, 0.85, 0.40) (normalised); `t = clamp(0.5 + 0.5 * dot(normal, light), 0, 1) ^ 1.15`; shadow = base x 0.58 mixed 30 percent toward `#1b2136`; highlight = base x 1.06 mixed toward `#fff1dc` by 12 percent x the base brightness (the brief does not define "brightness"; the design uses the relative luminance of the base in linear space); face = `mix(shadow, highlight, t)` x a height factor from 0.72 at y 0 to 1 at y 0.55 (smoothstep); clamped to 0 to 1 per channel. Lights are flat colours and skip `shadeFace`.
- Tests (`test/view/car-shading.test.ts`): hand-computed values for an up-facing, a down-facing and a side-facing face at heights 0, 0.275 and 0.55; the height factor at 0 (0.72) and 0.55 (1); `srgbToLinear('#ffffff')` is (1, 1, 1) and `srgbToLinear('#000000')` is (0, 0, 0); a flat colour passes through unchanged. Source line it should catch: swap the light's x sign, or apply the height factor to a light.

`subject-view.ts`: `buildCar` and its box constants are replaced by `buildSparkCar(): { geometry, material }`. It builds each part from the data (body and cabin with `ExtrudeGeometry` from the outline, depth along x after a quarter turn about Y, with the outline's z sign flipped so the turn is a proper rotation and no triangle winding is reversed; per-vertex x scaled by `bodyHalfWidthScale(z)` or `cabinWidthScale(y)`; boxes, cylinders and plates for the small parts), concatenates the position arrays by hand into one non-indexed `BufferGeometry` (no `three/examples` import), computes each triangle's normal and centre height, picks the base colour by part (and roof against window by the normal), calls `shadeFace`, and writes one colour per vertex to a `color` attribute in linear space. The material is one `MeshBasicMaterial({ vertexColors: true })`; the scene has no light, so the About text "no lighting" stays true. The shading is fixed in the car's own frame, so it turns with the car. The outer group origin stays at the box centre and the inner group is lowered by `SUBJECT_CENTRE_HEIGHT`, as now. The road code is unchanged apart from its colours (R8). `dispose()` releases the car geometry and material and the road's. The header comment "boxes and cylinders only" is replaced. The wheels and spokes are built once and instanced to the four positions (the spokes and rim disc only on the outer side of each wheel). `createSubjectView(roadPoints, options?: { carModel?: boolean })`: `carModel: false` (the overview) builds no car mesh.

### R11. The nine change groups of brief section 8

One group at a time, in this order. After each group: the User runs `npm.cmd test` then `npm.cmd run build` (one at a time, from `apps/shot-rail`) and looks at it in a browser; the report says what was not tested (the look in a real browser, WebGL output, the feel of the controls).

| # | Group | Files it may touch | What proves it |
| --- | --- | --- | --- |
| 1 | Tokens and palette | `palette.ts` (new tokens, helpers, legacy exports), `index.html` (`:root`, focus rule), `test/view/palette.test.ts` | contrast sweep (4.5 and 3), the hand-written ratio table (replaces the three old hand-worked ratios), the extended `:root` table, the stray-colour check (now skipping `car-profile.ts`), `mixHex` and `hexNumber` tests; build. The `:focus-visible` rule stays the first one in `index.html` and keeps `outline: 2px solid var(--focus)` (the focus-ring test reads the first match) |
| 2 | Layout shell (and the small-window notice, 36.4.2c) | `layout-rules.ts`, `layout.ts` (`applySizes`, the notice), `index.html` (grid, `#stage-frame`, regions, ids), `hints.ts` (a `title` on the dismiss button), `main.ts` (container ids only), `test/view/layout-rules.test.ts` | the sizing table (1366, 1280, 1340, 1336, 1920 x 1080, 2560, clamps, throws); build; the User checks no scroll at 1366 x 640 and 1280 x 640 |
| 3 | Left rail | `controls.ts`, `controls-rules.ts`, `guides-view.ts`, `samples-menu.ts` (tooltip with the key text), `index.html`, `layout-rules.ts` (`TERM_BINDINGS`), `main.ts` (lens squares, chips), `icons.ts`, tests `controls-rules` (`shotLengthHelpText`, `withKeyHint`) and the unchanged `mode-panels-rules` table | the new pure-text tests, existing tests, the focus-ring test (no `outline: none`, no `overflow: hidden`); the User checks the rail height (about 4 px spare, R3) and the Thirds and Safe area row |
| 4 | Dock | `index.html`, `icons.ts` (capture, info), `capture.ts` and `about-panel.ts` (one line each: set the title and leave the markup alone when the button already has children; approved by the User), `main.ts` only if an id changes | build, the stylesheet check, the User checks both buttons, the focus ring and the C and ? keys |
| 5 | Timeline | `timeline.ts`, `timeline-rules.ts`, `shot-strip.ts`, `shot-strip-rules.ts`, `cover-size-rules.ts`, `icon-button-rules.ts`, `icons.ts`, `palette.ts` (remove `FINDING_MARK`), `index.html`, `main.ts` (strip container, seek callback), tests for each rule file | time text tables, `stripChipText`, ruler ticks and label visibility, `pillCentre`, `coverRenderSize`, icon-button names against the key map; the User scrubs by drag, click and keyboard |
| 6 | Status_Block, Motion_Check_Button and popover, Readout (four rows), the About notes | `motion-check.ts`, `motion-check-button-rules.ts`, `readout.ts`, `readout-rules.ts`, `layout.ts` (hover Hint), `about-panel-rules.ts`, `about-panel.ts`, `docs/sources.md` (its "Notes shown in the app" table), `index.html`, `main.ts` | button text table, readout row text tables, the source-name and About-note tests (Property 22), the existing `motion-check-model` tests unchanged; the User checks open, Esc, outside click, focus return, `aria-expanded` of the popover, the four Readout rows, and the notes in the About panel |
| 7 | Right rail | `coverage-grid.ts`, `coverage-grid-rules.ts` (only if the Add tile needs a rule, with a test), `stage-overview.ts`, `subject-view.ts` (the `carModel` option), `index.html`, `main.ts` | the existing grid-rule and framing tests unchanged; build; the User checks tiles, names, Move-mode message, the overview at both widths |
| 8 | Stage colours | `main-view.ts`, `coverage-grid.ts`, `shot-strip.ts`, `stage-overview.ts`, `subject-view.ts` (road), `palette.ts` (delete the legacy exports whose last user is gone); `aux-renderer.ts` has no colour and is not touched | the stray-colour check in `palette.test.ts` (it fails on any literal that is not a palette value); the User compares the five views |
| 9 | Spark car | `car-profile.ts`, `car-shading.ts`, `subject-view.ts`, `palette.ts` (remove `CAR_*`), their two tests | the fit, outline, arch and shading tests; the User views the car from four sides and the nose, and checks every light sits on the body |

### R12. Existing tests that change

Only these, each rewritten by hand with new expected values: `test/view/timeline-rules.test.ts` (the counter text test, replaced by the `buildTimeTexts` rows), `test/view/palette.test.ts` (the three hand-worked ratios, the `:root` table, the stray-colour skip of `car-profile.ts`), `test/view/shot-strip-rules.test.ts` (adds `stripChipText`), `test/view/layout-rules.test.ts` (adds the sizing table), `test/view/controls-rules.test.ts` (a new file: `controls-rules.ts` had no test; it tests `shotLengthHelpText` and `withKeyHint`), any readout-rules test that fixes the eight-row labels, and `test/view/about-panel-rules.test.ts` (adds the source-name and About-note rows of Property 22; its existing rows, which check the six approved statements, must keep passing, so the notes are added as new lines in the "Labels" section and no existing line is reworded). `test/view/focus-ring.test.ts` (task 48.2) is unchanged and must keep passing: it accepts `overflow-x: clip` and `overflow-y: auto` (it rejects only `overflow`, `overflow-x` or `overflow-y` set to `hidden`, in CSS or as a script assignment), it rejects `outline: none` or `0`, it reads the first `:focus-visible` rule of `index.html`, and it needs `label.textContent = row.severityLabel` in `motion-check.ts`.

### Choices that go beyond the brief

- Sizing for windows taller or wider than 1366 x 640 (R2, steps 3 to 5): the brief gives numbers only for 640 high.
- Filmstrip pointer handling (R5): the container handles drag and click, because a native range input laid over the pictures cannot make a click snap to the picture's own frame (Requirement 12.4); the input remains for keyboard and screen readers.
- The first-time mode hint (`#mode-hint`, task 41.1) no longer sits in the page flow (it would break the vertical budget): it becomes a one-line strip over the bottom edge of the main view with its dismiss button, `--caption-bg`, and the same text and storage. Task 41.1's rule "it covers nothing" no longer holds.
- The caption "Main camera view · cam-1" in the pictures is built as a pill over the top-left corner of the main view (`--caption-bg`, 1 px `--accent`, radius 8), because the pictures show it; the brief does not describe it.
- No Undo (decision of 1 December): the pictures show an "Undo" link, but the app has nothing to undo, so the Status_Block holds the Status message and the Motion_Check_Button only, and the glossary entry says so.
- Requirement 18.2 is amended: a labelled control shows its key beside it where there is room; the Sample shot select and the number fields (`(Up/Down)`), and the Thirds and Safe area row if it does not fit, give the key in the tooltip and the Hint line. R3 lists which controls get a chip.
- The lens slider box is 24 px high, not the brief's 20 (Requirement 17.14), and the left rail's item gap is 6 px, not 7. The net effect on the 1 px spare is worked in R3 (about 4 px).
- The Readout has four rows and no "More" section (decision of 1 December). The "commonly said" notes, their sources and the cut-off sentence move to the About_Panel (R7a, Requirements 5.8, 17.18, 21.9). This replaces the brief's section 6 Readout line, which still describes a "More" disclosure (proposed by the Reviewer, never shown in a picture), and replaces the earlier open-by-default rule (open at 700 px high or more). The `onViewportChange` hook is removed with it; the small-window notice keeps the one-rAF resize callback.
- Focus return after an outside click (R6) and closing on Tab out of the popover.
- The palette tests are extended, not duplicated: legacy exports keep every group's test run green (R1), and the car colours are exempt from the stray-colour check because they are data.
- Thirds and Safe area stay native checkboxes (their checked state is announced natively) instead of `aria-pressed` buttons, so `guides-view.ts` keeps its `change` handlers.
- The overview's camera markers stay cones (they show the direction); the pictures show dots.
- Filmstrip and tile pictures are drawn with `object-fit: cover` from a 16:9 render, so at 1280 the filmstrip pictures (88 x 70) show the middle 71 percent of the frame.

### Requirements the design cannot meet as drawn

- Whether the left rail fits 616 px in Angle mode cannot be proved by a test. With the 24 px slider and the 6 px gap the arithmetic leaves about 4 px (R3); the figure is derived from the brief's own 1 px, not measured, so it is a checkpoint item for the User.
- Whether the Thirds and Safe area row fits its key chips in 218 px also cannot be tested; Requirement 18.2 now allows the tooltip-and-Hint fallback, so the requirement is met either way.
- P2: the Timeline layout (R5) assumes the Filmstrip exists, but Requirements 12 and 13 are P2.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — a formal statement about what the system should do.* PBT applies to some of this feature's pure logic (frame mapping, remap, target conversion, geometry) but `fast-check` is **not** one of the app's five pinned dependencies (Requirement 2.1), so no PBT library is available. Every property below is therefore implemented as a **deterministic sweep or a hand-computed table inside Vitest**: a loop over a fixed, enumerable input set (every integer in a range, every table row, a small fixed set of generated-by-formula vectors) using plain `if`/`throw` checks inside the loop — never `expect` per iteration — each throwing an `Error` that names the check, the loop index and the offending value, per the testing-conventions steering file. This keeps each check's cost near-zero and keeps failures debuggable without a counterexample shrinker.

### Property 1: Lens table

Sweep the 4 presets; each check asserts `horizontalDeg`/`verticalDeg` equal the requirement table to 1 decimal place, using the unrounded 24 mm vertical value 45.747° (open question 18). Catches: a wrong sensor height constant, swapped horizontal/vertical formulas, or incorrect rounding.

**Validates: Requirements 4.1, 4.2, 4.3.**

### Property 2: Lens invalid input

Sweep `[0, -1, -0.001, NaN, Infinity]`; each must throw naming the value. Catches: a missing or wrong-direction guard in `fieldOfViewForFocalLengthMm`.

**Validates: Requirements 4.6, 4.7.**

### Property 3: Label boundaries

Hand table of elevation values `{-10.1, -10, -9.9, 9.9, 10, 10.1, 59.9, 60, 60.1}` and fill values `{34.9, 35, 35.1, 69.9, 70, 70.1}`, each checked against the exact expected label. Catches: an off-by-one comparison operator (`<` vs `<=`) at any threshold.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4.**

### Property 4: Fill_Fraction examples

The three hand-computed NDC cases above, plus the behind-camera case (`projectToNdc` returns `false` for at least one point, caller reports 100). Catches: a sign error in the NDC clip/clamp formula, or a missed behind-camera short-circuit.

**Validates: Requirements 6.6, 6.7, 6.8, 23.19.**

### Property 5: Frame_Mapper whole, clamped, no -0, round trip

Sweep scrub values `{-5, -0.4, -0, 0, 0.4, lastFrame - 0.5, lastFrame, lastFrame + 5}` for clamping and wholeness, including an explicit `Object.is(result, -0) === false` check; sweep every whole frame `0..600` for `secondsToFrame(frameToSeconds(f, 30), 30) === f`. Catches: a clamp-before-round order bug, or an accumulated floating-point error in the seconds round trip.

**Validates: Requirements 11.3, 11.4, 11.6, 23.7.**

### Property 6: Frame_Remap contract

Sweep every displayed frame `0..599`: (a) purity, calling twice gives the same result; (b) result is a whole number; (c) result is in `[0, 1919]`; (d) `remap(0) === 0` and `remap(240) === 0`; (e) non-decreasing within each 240-frame lap window; (f) at least two distinct consecutive-frame step sizes occur across the sweep (speed varies); (g) `remap(-1)` and `remap(1.5)` both throw naming the value. Catches: a wrong modulo order, a wrong ease formula, a missing `min(..., BAKED_LAP_FRAMES - 1)` guard, or a missing input-validation branch.

**Validates: Requirements 3.5, 3.6, 3.7, 3.8, 3.9, 3.17, 23.16.**

### Property 7: Road validation boundaries

Sweep point counts `{2, 3, 100, 101}` on a flat, non-coincident, closed candidate road: 2 and 101 refused naming the count and range; 3 and 100 accepted. Separately, a flat road with one duplicated consecutive point, and a road with one point off the common `y`, are both refused. Catches: an off-by-one in the min/max check, or a missing flatness check.

**Validates: Requirements 3.11, 3.13, 23.17.**

### Property 8: Shot_Length boundaries

Sweep `{59, 60, 240, 600, 601}`: 59 and 601 refused naming the range 60–600; 60, 240, 600 accepted. Catches: an off-by-one in the shot-length guard.

**Validates: Requirements 8.9, 23.18.**

### Property 9: Target_Converter correctness

For a fixed small baked subject fixture and a fixed remap table, sweep every displayed frame `0..N-1`: exactly one keyframe exists at that frame index, its position equals `evaluateEntity(bakedSubject, 'subject', remap(f))`'s position (true-subject target), and the corresponding `centre-<id>` keyframe equals that position plus `(0, h, 0)` exactly (component-wise equality, since both are the same floating-point value shifted by an exact add). Catches: an off-by-one frame index, a forgotten height shift, or a target built from the wrong baked frame.

**Validates: Requirements 8.11, 8.14, 23.9.**

### Property 10: Shot_Builder scene shape

For each of the 4 shot types, assert `validateScene` does not throw, and assert the exact entity id list and the exact constraint-type-and-order list per entity (`['orbitAround','aimAt']` or `['followPath','aimAt']`, each with `order` strictly increasing in that sequence). Catches: a swapped constraint order, or a builder that silently adds or omits a constraint.

**Validates: Requirements 8.6, 8.7, 23.8.**

### Property 11: Two-target closed forms

For a fixed centre-target/subject-target fixture and a handful of frames, assert `evaluateEntity` position for an orbiting camera satisfies `camera.y === centre.y`, `hypot(camera.x - subject.x, camera.z - subject.z)` equals `radius` within `1e-9`, and the independently-computed `atan2(h, radius)` in degrees matches the Label_Module's Elevation input for that frame. Catches: a mixed-up target reference (aim using the shifted target, or orbit using the unshifted one).

**Validates: Requirements 5.9, 7.7, 8.14.**

### Property 12: S6 equivalence

Bake the combined `SceneSet` scene(s) and bake each camera alone (or each non-main camera together, orbit-only); sweep every frame of every camera and assert equality of all 7 baked values per frame (3 position and 4 rotation components) within `1e-9`, since `aimAt` output must also be unaffected by the other cameras in the scene. This is the spike itself, kept as a permanent regression test; its outcome (A or B) determines which code path `scene-set.ts` takes at runtime, fixed by the recorded result, not re-decided per run.

**Validates: Requirements 22.9, 22.10, 8.13.**

### Property 13: Subject orientation continuity across the lap boundary (KI-11 regression)

(a) *Default flat road.* Bake the default road's one-lap subject bake. The angular difference (PathKit `quatAngle` on the relative rotation `quatInverse(a) * b`) between baked frame 1919 and baked frame 0 is at most 2 degrees. Justification, stated as a design constraint on the default road points: the default road has no bend tighter than about 8 m radius, and one baked step is 0.0625 m, so the expected rotation per baked step is at most 0.0625 / 8 rad = 0.45 degrees.

(b) *Forced special case with teeth.* A deliberately twisted closed 3D loop (for example a 3D figure-8 like the one measured in KI-11), baked directly with `bake` and bypassing Road validation (test only), must show a seam difference (frame 1919 to frame 0) above 40 degrees. This proves the check can detect the snap.

(c) *What it catches:* the road becoming non-flat, or a change to the normal helper. A comparison against the largest step elsewhere is not used because the rotation per step is curvature times step length, so a seam on a tight bend could legitimately exceed other steps.

**Validates: Requirements 3.11, 3.4.**

### Property 14: Contrast ratio over the palette

Sweep every declared text/background colour pair in `TEXT_PAIRS`; each must be `>= 4.5`. Sweep every declared non-text pair in `NON_TEXT_PAIRS` (accent on panel, strong on panel, strong on control, the orange fill on panel, the focus ring on panel); each must be `>= 3`. A second sweep compares each pair's ratio with the hand-written value from `restyle-brief.md` section 2 (for example text on panel 15.86, strong on control 3.01), each within 0.01, so a token that drifts but still passes the floor is caught. The failure message names the pair. Catches: a palette colour changed without re-checking contrast, a pair dropped from either list, or a token that moved.

**Validates: Requirements 17.12, 17.13, 19.1, 19.2.**

### Property 15: Storage never throws

Sweep `readSetting`/`writeSetting` calls against a mock `localStorage` whose `getItem`/`setItem` throw; assert no exception escapes and `readSetting` returns the supplied fallback. Catches: a missing try/catch, or a try/catch that swallows the read but still throws on write.

**Validates: Requirements 20.2, 20.3.**

### Property 16: Layout sizing (restyle)

Sweep the hand table of R2 (1366 x 640, 1280 x 640, 1340 x 640, 1336 x 640, 1920 x 1080, 2560 x 640, 1000 x 500, 1366.9 x 640.4) and check `centreWidth`, `mainWidth`, `mainHeight`, `filmstripHeight` and `timelineHeight` against the hand-written numbers; then sweep every width from 1280 to 2600 at height 640 and check, with plain comparisons, that `mainHeight` is `floor(mainWidth * 9 / 16)` within 1 px, `filmstripHeight` is in 54 to 70, `timelineHeight` is `filmstripHeight + 42`, and `12 + mainHeight + 12 + timelineHeight + 10 + 52` is at most 640 (nothing scrolls); `NaN` and `Infinity` throw naming the value. Catches: a rounding change, a lost clamp, a main view that grows past the height budget.

**Validates: Requirements 17.1, 17.5, 17.11.**

### Property 17: Time texts and ruler (restyle)

For a shot of 240 frames: `pill[96]` is `Frame 96 · 3.20 s`, `pill[150]` is `Frame 150 · 5.00 s`, `readout[96]` is `96 / 239 · 3.20 s`, `pill[239]` is `Frame 239 · 7.97 s`; for every shot length 60 to 600 and every frame the pill text has the frame number first and exactly two decimals. `stripFrames(240)` is 0, 48, 96, 143, 191, 239 and each frame's fraction lies inside its own picture (picture k covers k/6 to (k+1)/6). `rulerTicks(239)` has a tick every 15 frames and a label on 0, 60, 120 and 180 only. `rulerLabelVisible` is false for a label whose widened box overlaps a pill box and true for one that clears it by more than 4 px; `pillCentre` never lets the pill leave the track. Catches: the old "Frame 12 of 239" format, a wrong decimal count, a label drawn under the playhead pill.

**Validates: Requirements 11.7, 12.2, 12.3, 17.16.**

### Property 18: Palette tokens agree with the stylesheet (restyle)

`mixHex('#1d1f21', '#f2f2f1', 0.10)` is `#323436`, with 0.62 it is `#a1a2a2`, and `mixHex('#17181a', '#ff8a1f', 0.18)` is `#412d1b`; `hexNumber('#20242a')` is `0x20242a`; bad input throws naming the value. Every `:root` colour in `index.html` equals its `palette.ts` export through a hand-written table (the existing table in `palette.test.ts`, extended), and the accent gradient has `145deg` and the three stops in order. Every colour literal in `index.html` and in each `src/view` file except `palette.ts` and `car-profile.ts` is a value of a palette string export (the existing stray-colour check). Catches: a CSS variable edited without the palette, or a view that uses a colour the palette does not have.

**Validates: Requirements 17.6, 17.12, 19.2.**

### Property 19: Spark car fits the box and keeps its outlines in order (restyle)

See R10. `carExtents()` stays inside 0.9 x 1.4 (from y 0) x 4.4, both outlines are simple polygons with a consistent winding, both arches lie inside the body outline, and every light sits within 12 mm of the outline at its z. Catches: a part pushed outside the box, an arch that crosses the top edge, a light left in the air.

**Validates: Requirements 3.1, 3.19.**

### Property 20: Baked shading (restyle)

See R10. `shadeFace` matches the hand-computed colours for an up, a down and a side face at three heights, the height factor is 0.72 at y 0 and 1 at 0.55, colour conversion round-trips, and flat colours are not shaded. Catches: a flipped light, a missing height factor, shading applied to a light.

**Validates: Requirements 3.20.**

### Property 21: Icon-only names and readout texts (restyle)

`iconButtonText` gives `Step back (Left arrow)`, `Play (Space)`, `Pause (Space)`, `Step forward (Right arrow)` and `Remove cam-2` for the chip with id `cam-2`, and the keys in those names equal the keys of `actionForKey`. `angleRowText('high angle', 206)` is `High angle · 20.6°` and `framingRowText('medium', 56)` is `Medium · 56%`; `motionCheckButtonState` gives `Motion check · 2 findings`, `Motion check · 1 finding` and `Motion check · no findings` for 2, 1 and 0, and a failure text when the check could not run. `coverRenderSize(102, 54, 1)` is 102 x 58, `(88, 70, 1)` is 125 x 71 and `(124, 72, 1)` is 128 x 72. Catches: a key changed in `key-map.ts` without the name, a missing singular, a picture that is too small for its box.

**Validates: Requirements 17.4, 17.18, 18.1, 18.2.**

### Property 22: About notes and their sources (restyle, decision of 1 December)

Every source id used by a note in `ANGLE_NOTES` has a readable name in `SOURCE_NAMES`; `docs/sources.md` contains each of those ids and each readable name; the About text has one "Commonly said" line for each of low angle, eye level and high angle, none shows a raw source id, and the overhead line reads "Overhead: no note, because no usable source was found."; `noteSourcesText` throws naming an id that has no name. Catches: a note whose source name is missing or has drifted from `sources.md`, an id shown to the User, a note shown without its "Commonly said" mark (Requirement 5.7).

**Validates: Requirements 5.7, 5.8, 21.9.**

## Error Handling

| Failure | Where | App behaviour |
| --- | --- | --- |
| `focalLengthMm <= 0` or non-finite | `lens.ts` | `Error` naming the value; UI shows the message and keeps the previous valid lens selected. |
| `fillFractionPercent` input out of `[0,100]` or non-finite | `labels.ts` call site | `Error` naming the value; this indicates a logic defect upstream (Fill_Fraction is defined never to exceed 100), so the UI treats it as an internal error message, not a user-input message. |
| Scrub value non-finite | `frame-mapper.ts` | `Error` naming the value; the Timeline ignores the scrub event rather than crashing. |
| `Frame_Remap` input not a whole number `>= 0` | `frame-remap.ts` | `Error` naming the value; indicates an internal caller defect (displayed frames are always produced as whole numbers by the Timeline), surfaced as an internal error. |
| Road point count outside `[3, 100]`, non-flat, or coincident points | app-level Road validation, before `bake` | Message naming the count/defect and the allowed range; Road is not baked; previous valid Road (if any) stays in effect. |
| `Shot_Length` outside `[60, 600]` or not whole | Move mode control | Message stating the range 60–600; previous valid value stays in effect. |
| `createCurve`/`validateScene`/`bake` throw for any other reason (e.g. a target referenced by `aimAt`/`orbitAround` does not exist) | `CameraRig.bake` | Caught, surfaced as "the camera move could not be built: `<message>`. Try a different setting."; Timeline stays paused on the last good frame. |
| `motionLinter` throws | `CameraRig.bake` | Caught, surfaced as "the motion check could not run: `<message>`."; the rest of the scene (camera views) still renders if baking itself succeeded. |
| `evaluateEntity` throws (unknown id or out-of-range frame) | any `evaluate` call | Treated as a programming defect (the app must never construct such a call from user input, since frames are always clamped first); logged, not shown as a user-facing message, and the frame is skipped (previous frame's drawn image is left on screen) rather than crashing the render loop. |
| `localStorage` throws or is unavailable | `storage.ts` | Caught internally; default settings are used; no error shown to the user (Requirement 20.3). |
| PNG blob creation fails (Capture) | `capture.ts` | Message stating what failed and that the user can try again or use the browser's own screenshot tool. |
| Seventh camera added | Angle mode control | Message stating the limit of 6 cameras; the add action is refused, existing cameras are unchanged. |

## Testing Strategy

**Unit tests** (Vitest, hand-computed expectations, no PBT library available):
- One example-based test file per logic module (`lens`, `labels`, `fill`, `frame-mapper`, `frame-remap`, `target-converter`, `shot-builders`, `scene-set`, `contrast`, `storage`), each under 5 seconds, each importing only via `.js`-suffixed relative paths.
- Each of the Correctness Properties above is one deterministic-sweep or hand-table test, implemented as plain `for` loops with `if (...) throw new Error('<check name> failed at index <i>, value <v>')`, per the testing-conventions steering file; `expect` is reserved for the single once-per-test final assertion (e.g. "no error was thrown" is implicit; where a thrown-error case is itself under test, `expect(() => fn()).toThrow(...)` is the once-per-case use, matching the steering file's "call `expect` only for once-per-run checks").
- Thrown-`SceneError` assertions use a `SceneError` instance with `toThrow`, never a plain `Error`, per the testing-conventions steering file.
- Spike tests S1–S6 (`test/spike/`) are permanent regression tests, not throwaway scripts; S1–S5 assert their claims (constant speed, correct keyframe round trip, fixed offset, height/aim closed forms) and fail the build if broken, while S5 only prints its timing (never asserts against `S5_TARGET_MS`) and S6's assertion is the equivalence check in Correctness Property 12, whose *result* (which outcome) is read once by a human and hard-coded into `scene-set.ts`, not re-branched on at runtime.

**Integration-style tests** (still Vitest, no real browser): building a full `RigSettings` → `SceneSet` → bake → `motionLinter` pipeline for each of the 3 sample shots and asserting `validateScene` acceptance end to end (Requirement 10.5); these are example tests (fixed sample data), not properties.

**Not covered by any automated test** (Requirement 25): visual appearance, actual WebGL rendering output, real-browser behaviour (including the Vite `fs.allow` dev-server configuration), PNG download completion, and the subjective feel of drag/keyboard controls. These are listed again in "What this design cannot verify" below.

## Decisions for the user to confirm

- `EASE_AMPLITUDE = 0.5` and the `u + A·sin(2πu)/(2π)` periodic ease shape (other shapes, e.g. a cosine ease, would also satisfy Requirements 3.5–3.9).
- Baking exactly one lap (`BAKED_LAP_FRAMES = 1920`) and reading it via modulo, rather than baking the whole shot length at the oversampled rate.
- The push-in and crane rail anchor formulas (start/end points and `PUSH_IN_END_RATIO = 0.4`, `CRANE_RISE_M = 6`).
- `ORBIT_SWEEP_DEG = 180` as the full sweep an orbit shot covers over its whole length.
- Fill_Fraction is clipped to `[0, 100]` so it can never exceed 100, which Requirement 6.8 requires; this means a subject larger than the frame and a subject exactly filling the frame both read 100.
- The subject's entity origin is defined as its oriented-bounding-box centre, and the Road's constant `y` is set to `SUBJECT_CENTRE_HEIGHT` so the car sits on the ground as drawn.
- The Coverage_Grid renders only in Angle_Mode (never pre-rendered while in Move_Mode).
- `CAMERA_RADIUS_MIN/MAX` (3 m, 60 m) and `CAMERA_HEIGHT_MIN/MAX` (-0.5 m, 40 m, relative to subject centre).
- The three sample shots' starting bearing/height/distance/lens values.
- The wording of Requirement 3.13: this design recommends citing the arc-length table's accuracy note (not KI-11) for the 100-point upper bound.
- The wording of Requirement 8.11 and the glossary's `Target_Converter` entry: "the baked position at that frame" should be understood as "the baked position at the baked frame selected by the Frame_Remap for that displayed frame", not the displayed frame read directly from a bake at `FRAME_RATE`.
- The Vite `server.fs.allow` setting allowing access to the repository root, to be confirmed by running the dev server in a real browser.
- The Spike S5 100 ms target is a printed observation, not an assertion, and depends on the machine it runs on.
- Restyle (see "Restyle", "Choices that go beyond the brief"): the sizing rule for windows taller or wider than 1366 x 640; pointer scrubbing on the Filmstrip handled by the container so a click snaps to the picture's frame; the first-time mode hint becomes a strip over the bottom of the main view; focus returns to the Motion_Check_Button after an outside click only when focus was inside the popover; the Thirds and Safe area squares stay native checkboxes; the Stage_Overview is no longer square; the car in the overview is a flat marker.

## What this design cannot verify

Per Requirement 25: how the app looks; actual WebGL rendering output; behaviour in a real browser (including whether the Vite dev server actually serves `packages/pathkit/src/index.ts` given the proposed `fs.allow` setting); whether a captured PNG actually downloads correctly; and the subjective feel of drag, keyboard and scrub controls. These require the user to check by hand and the Reviewer to render screenshots in a clean copy. For the restyle this also covers: the real height of the left rail at 640 px (the brief leaves 1 px spare), whether the Thirds and Safe area rows fit 244 px with their key chips, the look of the Spark car from every side (the lights must lie on the body in every view), the popover and hover guide positions, and the focus ring on every new control.
