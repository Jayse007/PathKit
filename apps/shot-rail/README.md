# Shot Rail

Shot Rail is demo app 1 for PathKit. It is a small camera-planning tool that runs in the browser. A car drives along a road. You place cameras around it and look at the shots they give. It uses only the public interface of PathKit (`packages/pathkit/src/index.ts`) for its motion.

Part of the PathKit repository, built for the Kiroween 2026 hackathon (Skeleton Crew category). MIT licence: see LICENSE at the top of the repository.

"Shot Rail" is a working name. It has not been checked for trademarks.

Live demo: https://jayse007.github.io/PathKit/shot-rail/

New here? Read the [user guide](../../docs/user-guide.md).

## What it does

- The subject is the car only. It is drawn from simple shapes. The car is drawn in code, with its shading baked into the colours and no scene light.
- There are two modes: angle and move. Angle mode is for choosing camera angles on the car. Move mode builds shots of four types: push-in, orbit, tracking and crane.
- A timeline plays the shot, and you can step through it frame by frame. Time is counted in whole frames.
- Each shot shows labels (angle and framing) and one-line explanations of the terms.
- Two optional guides can be drawn over the main view: a rule-of-thirds grid and a safe-area frame.
- Capture saves the main view at the frame shown now as a PNG file. The file name is `shot-<slug>-frame-<4-digit>.png`, for example `shot-orbit-around-the-car-frame-0120.png`. If you edit a shot, its name becomes `custom-shot-YYYYMMDD-HHMMSS`. The guides are not drawn in the PNG.
- Reduced motion follows the system setting only. There is no toggle in the app and nothing is stored for it.
- The About button (key `?`) opens the About panel, which states the limits below.

## Honest limits

These are the same limits as in the About panel in the app.

- The car is a stand-in drawn from shapes. There is no lighting, exposure or depth-of-field simulation.
- Angles are measured from the world axes and not from the car's heading, so a turning car changes its relation to a fixed-bearing camera.
- PathKit allows one path per scene, so the car and the cameras are baked (worked out ahead of time) in separate scenes. All the cameras share one scene, because a check made while building this app found that one scene gives the same values as separate scenes. That scene has one path, the main camera's rail, so only the main camera can be a push-in or crane shot.
- The lens maths assumes a sensor 36 mm wide. Another sensor changes the angles.
- This app is rough planning. It is not a prediction of real footage.
- Rail cameras (push-in and crane) move along a fixed rail, do not follow the car, and only aim at it.
- The label cut-offs (for angles and shot sizes) are this app's own. The film guides checked describe angles and shot sizes in words and give no degrees or percentages.

The explanation texts paraphrase the pages listed in `docs/sources.md`. No text, image, font or data from those pages is copied into the app.

## Stored settings

The app stores almost nothing. It uses `localStorage` only, every read and write is inside try/catch, and if storage is unavailable the app uses default settings and keeps working. It makes no network call and sends no analytics.

Every key it stores (each name starts with `shot-rail:`):

| Key | What it holds |
| --- | --- |
| `shot-rail:hintSeenAngle` | Whether the first-time hint for angle mode has been dismissed. |
| `shot-rail:hintSeenMove` | Whether the first-time hint for move mode has been dismissed. |
| `shot-rail:thirdsGuideOn` | Whether the rule-of-thirds guide is on. |
| `shot-rail:safeAreaGuideOn` | Whether the safe-area guide is on. |

No other key is stored.

## Run it

Run these from the `apps/shot-rail` folder in Windows PowerShell. They use `npm.cmd` because PowerShell blocks `npm.ps1`.

```
npm.cmd ci
npm.cmd test
npm.cmd run build
```

`npm.cmd ci` installs the exact versions listed in `package-lock.json`. It is needed once on a fresh copy of the repository.

`npm.cmd test` runs the tests once. `npm.cmd run build` makes a production build. `npm.cmd run dev` starts a local development server; Vite prints the address (the page is under /PathKit/shot-rail/). The development server has been tested and works.

Shot Rail works best in a desktop window of 1280 x 640 or larger. It is made for desktop browsers; phones and tablets are not a target. In a smaller window it shows a notice.

## Dependencies

Exact versions, pinned in `package.json`: `three` 0.187.0 (runtime), and `@types/three` 0.187.0, `vite` 7.3.8, `vitest` 3.2.7 and `typescript` 5.9.3 (build and test only). The licences are listed in the About panel and in `THIRD_PARTY.md`.

## Notes

`docs/build-notes.md` has a short entry for each build task. `docs/sources.md` records the source of every explanation text.
