# Building an app on PathKit

This guide shows how an app uses PathKit, and what PathKit cannot do. Every claim was checked against
`packages/pathkit/src` or against the app file named next to it.

## 1. What PathKit is and is not

An **entity** is anything with a position and a rotation: a camera, a car, a drone, a light.
PathKit moves entities along a path, around a point and at a target. It works the motion out ahead of time,
for every frame, and it can check that motion for problems. It draws nothing. In the two demo apps, Three.js
does the drawing, and PathKit only supplies the numbers.

## 2. How an app gets PathKit

PathKit is not published to npm (`packages/pathkit/package.json` has `"private": true`). An app reaches it by
relative path. Each app has a small file that re-exports the library:

- Shot Rail: `apps/shot-rail/src/logic/pathkit.ts`
- Skeleton Bench: `apps/skeleton-bench/src/pathkit-api.ts`

Both files read `export * from '.../packages/pathkit/src/index.js'`. `index.ts` is the only supported entry
point of the library, so the apps import nothing else from it. The rest of the app imports from its
re-export file. The `.js` ending is required, even though the file on disk is `.ts`.

## 3. The recipe

Five steps. Each has a reason.

1. **Describe a scene.** A scene is plain data: the frame rate, the number of frames, one path, the named
   targets, and the entities with their constraints. A **constraint** is one rule an entity obeys, such as
   "follow the path". The reason: the scene is the only input, so you can test it without drawing anything.
2. **Bake it once.** To **bake** is to work out the position and rotation of every entity on every frame and
   store them. The reason: all the work is done once, so reading a frame later costs no calculation.
3. **Read a frame.** `evaluateEntity` copies the stored numbers for one entity and one frame into a buffer you
   provide. The reason: reading changes nothing and creates no new objects, so it is safe to call every frame.
4. **Check the motion.** `motionLinter` is a **linter**: a checker that reports problems and fixes nothing.
   The reason: rough motion, such as a sudden speed jump, can be caught from the numbers without watching the whole shot.
5. **Draw.** Give the position and rotation to your renderer. The reason: PathKit has no renderer.

A **frame** is one numbered step of time. Frames are whole numbers. Time in seconds is the frame number
divided by `fps` (frames per second).

```ts
import { bake, evaluateEntity, motionLinter } from './logic/pathkit.js';
import type { OutBuffer, Scene } from './logic/pathkit.js';

const scene: Scene = {
  fps: 30,
  frameCount: 240,
  path: { points: [{x:-10,y:0,z:-10},{x:10,y:0,z:-10},{x:10,y:0,z:10},{x:-10,y:0,z:10}], closed: true },
  targets: { origin: { x: 0, y: 0, z: 0 } },
  entities: [
    { id: 'car', forwardAxis: '+Z', upAxis: '+Y',
      constraints: [{ type: 'followPath', order: 0, influence: 1, speed: 5, startOffset: 0, alignToPath: true }] },
    { id: 'camera', forwardAxis: '-Z', upAxis: '+Y',
      constraints: [
        { type: 'orbitAround', order: 0, influence: 1, target: 'origin', radius: 12, axis: '+Y', speed: 30, startAngle: 0 },
        { type: 'aimAt', order: 1, influence: 1, target: 'origin' },
      ] },
  ],
};

const baked = bake(scene);
const out: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
evaluateEntity(baked, 'camera', 60, out);
const findings = motionLinter(scene, baked);

// Checked results (see the note below):
//   camera at frame 0   -> position 0.00 0.00 12.00
//   camera at frame 60  -> position 10.39 0.00 6.00      (the call above)
//   camera at frame 239 -> position -10.29 0.00 -6.18
//   motionLinter        -> an empty list
```

These outputs were checked by running a version of this scene against the real library on 4 December 2026.
That version also gave the car a keyframed target. A target only affects an entity that names it, and the
camera does not name that one, so the camera lines do not depend on it. The camera lines also follow from the orbit formula in
`packages/pathkit/src/bake.ts` (`applyOrbitAround`): speed 30 degrees per second at 30 fps is 1 degree a frame,
so frame 60 is 60 degrees round.

Two calls that throw, also checked by running:

```ts
evaluateEntity(baked, 'camera', 240, out); // Error: Frame 240 is outside the valid range [0, 239]
bake({ ...scene, fps: 0 });                // SceneError: fps must be a positive integer, got 0
```

`bake` checks the scene first and throws a `SceneError` for the first problem it finds. `SceneError` is
exported from the library.

## 4. Patterns the two apps use

**Bake when the scene changes, read frames the rest of the time.**
Skeleton Bench bakes its four camera laps once, when the page loads (`bakeLaps` in
`apps/skeleton-bench/src/pathkit/laps.ts`). Shot Rail bakes again when a setting changes. `RebakeScheduler` in
`apps/shot-rail/src/view/camera-rig.ts` collects changes made within one animation frame and bakes once.
A failed bake keeps the last good one.

**Turn a slider or the clock into a whole frame number.**
`evaluateEntity` accepts only whole numbers. Skeleton Bench turns an angle in degrees into a frame from 0 to 359
with `angleToFrame` (`apps/skeleton-bench/src/logic/frame-mapper.ts`). Shot Rail checks the frame before it reads
(`evaluateSubject` in `camera-rig.ts`).

**One scene has one path, so use several scenes.**
Shot Rail bakes the car in its own scene, on the road (`bakeSubject` in `camera-rig.ts`). The cameras go in a
second scene, built by `buildSceneSet` (`apps/shot-rail/src/logic/scene-set.ts`). That scene takes the main
camera's path, so only the main camera can be a rail shot. The code refuses a rail shot on any other camera.

**Make a target from baked positions.**
A camera can aim at something that moves. Shot Rail reads the car's baked positions and turns them into a
keyframed target, one keyframe per frame (`buildKeyframedTarget` in
`apps/shot-rail/src/logic/target-converter.ts`). The camera scene then aims at that target.

**Easing is app code.**
PathKit has no easing. Shot Rail's car drives at constant speed in its scene. The app bakes the car at 1920
frames and picks which baked frame to show for each displayed frame, which eases the motion
(`remapDisplayedFrame` in `apps/shot-rail/src/logic/frame-remap.ts`).

**Run the linter and show what it finds.**
Shot Rail runs `motionLinter` after every successful bake, keeps the findings for the main camera
(`findingsForMain` in `camera-rig.ts`) and lists them in a pop-up (`apps/shot-rail/src/view/motion-check.ts`).

## 5. Limits

- **Three constraints only:** `followPath`, `aimAt` and `orbitAround`. There is no parent or dependency system
  between entities, no scale (a baked frame holds a position and a rotation only), and no built-in easing.
  Source: the `Constraint` type and `Entity` in `src/scene.ts`; `BakedData` in `src/bake.ts`.
- **One path per scene.** `Scene.path` is a single path, and `bake` builds one curve from it. Source:
  `src/scene.ts`, `bake` in `src/bake.ts`. Even a scene that never uses `followPath` needs a valid path
  (Skeleton Bench gives its orbit scenes a two-point placeholder path: `apps/skeleton-bench/src/pathkit/laps.ts`).
- **Whole frames only.** `evaluateEntity` throws unless the frame is a whole number from 0 to
  `frameCount - 1`. Source: `src/evaluate.ts`.
- **Everything is baked ahead of time.** PathKit cannot follow live input, such as a moving mouse. A change of
  settings means baking again. Source: `bake` in `src/bake.ts`; `evaluateEntity` only reads stored data.
- **Open and closed paths.** On an open path the entity stops at the end and stays there. The linter reports
  this as `path-end-reached`. A closed path needs at least 3 points and an open path at least 2. The curve
  also rejects two neighbouring points at the same spot. Source: `src/bake.ts`, `src/curve.ts`.
- **`orbitAround` changes position only.** It takes one of six axis tokens (`+X`, `-X`, `+Y`, `-Y`, `+Z`,
  `-Z`), not any direction. It does not turn the entity. Spinning a part in place is done in the app.
  Source: `applyOrbitAround` in `src/bake.ts`, `checkOrbitAround` in `src/scene.ts`.
- **The linter has five checks and only reports.** It never fixes anything and never changes its inputs.
  Source: `src/linter.ts`.

  | Code | Severity | What it reports |
  | --- | --- | --- |
  | `path-end-reached` | info | An entity reaches the end of an open path. |
  | `rotation-conflict` | warning | An entity has two or more constraints that drive its rotation. |
  | `aim-vertical` | warning | An aim points within 3 degrees of straight up or down. |
  | `speed-spike` | warning | A frame's speed is more than 3 times the entity's median speed. |
  | `roll-change` | warning | The entity rolls more than 15 degrees between two frames. The 15 can be changed with the `rollThresholdDegPerFrame` option. |

- **The core is frozen.** `packages/pathkit/src` changes only through an approved spec task. A hook blocks
  agent writes there. Source: `docs/adding-a-constraint.md`, section "The core is frozen".
- **Units.** PathKit does not convert units. The apps use metres for distances and frames at 30 fps. In
  `src/scene.ts`, the `orbitAround` comments give `radius` in metres, `speed` in degrees per second and
  `startAngle` in degrees. `followPath` speed is in path units per second (`src/bake.ts`), which are metres when
  the path points are in metres. Rotations are quaternions (four numbers). The linter's roll threshold is in
  degrees per frame.

## 6. Where next

- To add a fourth constraint, read [adding-a-constraint.md](adding-a-constraint.md).
- To see a finished app, open [apps/shot-rail](../apps/shot-rail) or [apps/skeleton-bench](../apps/skeleton-bench).
