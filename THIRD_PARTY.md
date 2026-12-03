# Third-party software and materials

Last checked: 3 December 2026. Update this file whenever something is added.

- One third-party package is inside a built app: `three` 0.187.0, MIT.
- Everything else listed here is a build-time or test-time tool. None of it is inside a built app.
- Versions below were read from the `package.json` and `package-lock.json` files of `packages/pathkit`, `apps/shot-rail` and `apps/skeleton-bench`. The package totals are from a clean install on Windows on 29 November 2026, recounted from the lock files on 3 December 2026.

## Ships inside a built app

| Package | Version | Licence | Where | Use |
| --- | --- | --- | --- | --- |
| `three` | 0.187.0 | MIT | Shot Rail, Skeleton Bench | draws the 3D views |

Both built apps keep the Three.js licence notice (its copyright and permission text) at the end of the built JavaScript file, as the MIT licence requires. The setting is `esbuild: { legalComments: 'eof' }` in each app's `vite.config.ts`.

PathKit itself is part of this repository, MIT licensed, and has no runtime dependencies.

## Build-time and test-time tools

These are not inside a built app. They are used to build, type-check and test.

| Package | Version | Licence | Where | Use |
| --- | --- | --- | --- | --- |
| `vite` | 7.3.8 | MIT | Shot Rail, Skeleton Bench (also in the PathKit lock, as a dependency of Vitest) | development server and production build |
| `vitest` | 3.2.7 | MIT | PathKit, Shot Rail, Skeleton Bench | test runner |
| `typescript` | 5.9.3 | Apache-2.0 | Shot Rail, Skeleton Bench | type checking |
| `@types/three` | 0.187.0 | MIT | Shot Rail, Skeleton Bench | type definitions for `three` |
| `fast-check` | 4.10.2 | MIT | PathKit | property-based tests |

The two demo apps pin exact versions in their `package.json` files. PathKit's `package.json` gives ranges (`fast-check` `^4.0.0`, `vitest` `^3.2.0`); its `package-lock.json` resolves them to the versions in the table.

## Totals from a clean install on Windows (29 November 2026)

Counted from the `license` field of each installed package after a clean install (`npm ci`) on Windows.

| Install | Packages | Licences |
| --- | --- | --- |
| PathKit (`packages/pathkit`) | 52 | 48 MIT, 2 ISC, 1 BSD-3-Clause, 1 Apache-2.0 |
| Shot Rail (`apps/shot-rail`) | 59 | 53 MIT, 3 Apache-2.0, 2 ISC, 1 BSD-3-Clause |
| Skeleton Bench (`apps/skeleton-bench`) | 59 | 53 MIT, 3 Apache-2.0, 2 ISC, 1 BSD-3-Clause |

The `package-lock.json` files list more packages than this: 103 for PathKit and 110 for each app. The difference is 53 optional build programs for other operating systems (all MIT, for example the `@esbuild/*` and `@rollup/rollup-*` packages), of which only two install on Windows. A recount of the lock files on 3 December 2026 gives 103 - 53 + 2 = 52 and 110 - 53 + 2 = 59, and the licence counts match once the platform programs are removed.

None has a copyleft licence. The packages other than the ones in the tables above are the dependencies of the tools. Only `three` ends up inside a built app.

## Build services

The workflow `.github/workflows/deploy-pages.yml` uses four GitHub actions. They run on GitHub's servers at build time. Nothing from them ships inside an app, and none is a dependency of PathKit or of an app.

- `actions/checkout` (v4): MIT, read from the `LICENSE` file on the repository's main branch.
- `actions/setup-node` (v4): MIT, read from the `LICENSE` file on the repository's main branch.
- `actions/upload-pages-artifact` (v3): MIT, read from the `LICENSE` file on the repository's main branch.
- `actions/deploy-pages` (v4): MIT, read from the `LICENSE` file on the repository's main branch.

## Fonts, images, icons, sounds, models and data

Both apps use the system font stack, so there is no font file. Neither app contains an image file, an icon file, an icon library, a sound, a 3D model file or a dataset. The car, the machines and Shot Rail's small icons are drawn in code. The specifications shown in Skeleton Bench are invented sample data.

## Facts and sources

The explanation texts and facts shown in the apps paraphrase web pages. No text, image, font or data from those pages is copied into the apps. Each app lists its pages and what each page supports:

- Shot Rail: `apps/shot-rail/docs/sources.md` and `apps/shot-rail/THIRD_PARTY.md`. Some of the pages are published under CC BY-NC (a chapter by Reid and Sanders, two LibreTexts pages and a text by Perkins). Nothing of theirs is copied, only paraphrased facts.
- Skeleton Bench: `apps/skeleton-bench/docs/sources.md` and `apps/skeleton-bench/THIRD_PARTY.md`.

## Methods (published algorithms, implemented from scratch)

No code was copied from the sources below. They describe methods only.

- Centripetal Catmull-Rom splines (Barry and Goldman 1988; Yuksel, Schaefer and Keyser 2011).
- Rotation-minimizing frames by the double reflection method (Wang, Juttler, Zheng and Liu 2008).
- Monotone cubic interpolation with Fritsch-Butland slopes (Fritsch and Butland 1984).

## Tools and inspiration

- Kiro (AWS) is the development environment. It is a tool, not a dependency.
- The 2025 Kiroween winner InteractionKit (MIT) was studied for how it organises a template
  (steering files, hooks, setup scripts). Patterns only; no code was copied.
