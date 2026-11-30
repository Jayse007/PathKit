# Brief: Skeleton Bench (demo app 2), a 3D equipment workbench

Written by the reviewer for Kiro to turn into requirements, design and tasks. It is a brief, not a spec.
Status: DRAFT 2, 2026-11-24. It sits beside the project document "Demo app 2 pitch" (v2), which holds the research.
If anything here is unclear or conflicts with the repository, stop and ask before building on it.

## Goal

A browser workbench where a person turns a machine, zooms in, drags it across the screen, takes it apart and reads about each part.
It works with mouse and keyboard.
Three machines: a centrifugal pump, a shell-and-tube heat exchanger, a desk lamp. All built in code from Three.js shapes.

PathKit is used for: the orbit camera (`orbitAround` plus `aimAt`), the zoom rails and zoom-to-part rails (`followPath` plus `aimAt`),
curved eased part paths for the exploded view, and the motion linter on the guided tour.
PathKit is NOT used for: spinning a part in place (the impeller), dragging the machine, or the cursor. Do not claim otherwise.
PathKit bakes its paths ahead of time and cannot follow live input.

## Structure and scope

- Folder: `apps/skeleton-bench/`, self-contained (own `package.json`, lock file, `tsconfig.json`, `vite.config.ts`, `.gitignore`).
  No code is shared with `apps/shot-rail/`.
- The app imports PathKit only through `packages/pathkit/src/index.ts`.
- Do not edit anything under `packages/pathkit`, any other `package.json`, `scripts/guard-*`, `.kiro/hooks/guard-*`,
  `scripts/check-constraints*` or `scripts/setup*`. Name no new file or hook with the prefix `guard-`.
- New files only inside `apps/skeleton-bench/`, plus the spec in `.kiro/specs/skeleton-bench/`. The one existing file that may change is its README.
- Vite `base` is `/PathKit/skeleton-bench/`. The deploy workflow is a later, separate task.
- No network calls at run time. No analytics, no paid service.
- Kiro cannot run terminal commands here. Same one-line-command rule as the Shot Rail brief.

## Build order (one phase at a time, spec first)

0. **Spike** (tests and one manual check). Write results in `docs/build-notes.md`. If one fails, stop and ask.
   - S1: bake one full orbit lap (`orbitAround`, axis +Y, `aimAt` the machine centre); read any whole frame with `evaluateEntity`.
   - S2: bake a zoom rail (`followPath` plus `aimAt`); the last frame is not inside the machine's bounding box.
   - S3: `motionLinter` on the guided tour returns a findings list without errors.
   - S4 (manual, by the user): `PerspectiveCamera.setViewOffset` moves the machine on screen without breaking orbit, zoom or clicking a part.
     If it does not, the fallback is to move the machine and re-bake the rails when the drag ends (3 to 12 ms per bake).
1. Logic (pure, tested): frame mapping, drag range, explode easing, part list and data checks.
2. One machine end to end (pump), then the other two and the inventory.
3. Interface and the two looks, accessibility pass (about a third of the work).
4. Deploy.
6. Manual and notes.

## Features, in priority order

1. Orbit: drag on the empty bench or on the machine, or arrow keys, scrubs the baked lap (angle becomes a whole frame number).
2. Zoom: scroll wheel, `+` and `-`, or a slider scrubs a baked zoom rail. The rail never enters the machine.
3. **Move across the screen:** a visible Rotate / Move toggle (key `M`). In Move mode a drag, or the arrow keys, slides the machine inside a
   bounded "bench area". The range is clamped, a `Reset position` button and key `R` return it, and it is tied to the explode amount so
   exploded parts cannot leave the screen. Implemented as a view offset (see S4), not by PathKit. A non-drag way to move is required
   (accessibility: WCAG 2.2 "Dragging Movements").
4. Explode: slider (0 to 100%) and key `E`. Each part follows its own short curved, eased path, one PathKit scene per part, all baked at load.
5. Inspect: click, or Tab then Enter, on a part. The inspector shows name, job, material, and typical position. Sample specifications
   are invented and labelled "sample data".
6. Inventory: three machine cards (pump, heat exchanger, desk lamp), each with a thumbnail drawn in SVG by us.
7. Guided tour: a Tour button plays a camera path that visits the parts (`followPath` plus `aimAt`). The motion check panel lists linter findings.
8. Theme toggle: **X-ray skeleton** (default) and **Clean engineering**. Same layout, two sets of colour settings and two material sets. Remembered in `localStorage` inside try/catch.

**Cut:** flow mode, parametric edit, voice, a language model at run time, CAD kernels, imported models.

## Machines (parts are named objects, shared by the explode path, the inspector and the keyboard order)

- Pump: casing, impeller, shaft, bearing housing, mechanical seal, flange, bolts (one group), motor.
- Heat exchanger: bonnet (front head), tube sheet, shell, U-tube bundle (many U-shaped tubes merged into one mesh, one part), baffles and tie rods, shell nozzles.
- Desk lamp: base, upper arm, spring, elbow joint, forearm, shade (lamp head), bulb holder.
- **Accuracy rule:** every fact shown for a part is checked against at least one reputable source and recorded in `docs/sources.md`
  (part, claim, source, date checked). Nothing is shown from memory. The user checks the text before it ships.

## Interface

| Region | Contents |
| --- | --- |
| Stage (centre) | The machine on a faint bench grid. Selected part highlighted |
| Inventory (left) | Three machine cards |
| Inspector (right) | Part name, job, material, position, "sample data" label. Empty state: "Pick a part to read about it" |
| Control bar (bottom) | Rotate / Move toggle, Explode slider, Orbit scrub, Zoom, Tour, Reset position, Theme toggle |
| Motion check (small) | Linter findings in plain words |

Looks: **X-ray skeleton**: near-black background, bone-ivory translucent fills, thin cyan edges (Three.js `EdgesGeometry`), one orange accent for the selected part;
no bats, cobwebs or stock horror. **Clean engineering**: light neutral background, solid matte parts, one blue accent.
Intuitive-use rules and accessibility: the same as the Shot Rail brief (sample loaded at start, visible labels and key hints, first action works within about ten seconds,
contrast at least 4.5 to 1 in BOTH looks, focus ring, no meaning by colour alone, reduced motion respected, a keyboard path for every mouse action).
Mouse conventions: left-drag rotates (Rotate mode), left-drag moves (Move mode), wheel zooms, click selects.

## Honest limits (shown in an About panel and the README)

- Machines are simplified models built from shapes. Specifications are invented sample data.
- The impeller spin, dragging and the cursor are ordinary Three.js, not PathKit.
- PathKit bakes its paths ahead of time and cannot follow live input.

## Tests (Vitest, in the app folder, run with `npm.cmd test`)

Hand-written expected values. No browser, no network.
1. Angle to frame number: 0, 90, 180, 359.9 and 360 degrees give the exact frames; negative angles wrap; never fractional.
2. Zoom value (0 to 1) to frame: both ends, the middle, clamped outside the range.
3. Drag range: inside, on the edge, outside (clamped), reset, and the range shrinks as the explode amount grows.
4. Explode easing: at 0 and 100% every part is at its rest and end position; never a frame outside the baked range.
5. Part data: every part has an id, name, job, material and a source id that exists in `docs/sources.md`; ids are unique; keyboard order lists every part once.
6. Scenes pass `validateScene`; `orbitAround` has a lower `order` than `aimAt`.
8. Spike results S1 to S3 kept as tests. Each task names a "source line it should catch".

## What Kiro cannot test (say so in the final report)

How it looks, WebGL output, the view offset, clicking a part, load time. The user checks these;
the reviewer renders screenshots in a clean copy. Say plainly what was not tested.

## Notes and manual (deliverable)

Keep `apps/skeleton-bench/docs/build-notes.md` (one short entry per task: what was done, what broke, what Kiro got wrong, which PathKit feature was used)
and `docs/sources.md`. The reviewer later merges the notes into `docs/building-an-app-on-pathkit.md`.

## Licences (checked 2026-11-24 from primary sources; add to `THIRD_PARTY.md` when used)

- three MIT; `@types/three` MIT; Vite MIT; Vitest MIT; TypeScript Apache-2.0 (npm registry).
- Fonts: none chosen; the user checks each licence first. No images, icons or sounds from outside.
- The name "Skeleton Bench" is a working name and is not trademark-checked. Never use J.A.R.V.I.S., Marvel or Stark names.
