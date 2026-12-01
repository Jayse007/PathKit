// Layout sizing tests (task 36.4.2a: design R2 and Property 16). Every expected number is worked by hand from
// the rule in the design, not read from the code under test:
//   column = H - 24; maxMain = column - 12 - (54 + 42) - 10 - 52; main width = W - 572; main height = floor(width * 9 / 16),
//   capped at maxMain (then the width is round(maxMain * 16 / 9)); filmstrip = clamp(column - mainHeight - 116, 54, 70);
//   timeline = filmstrip + 42. W and H are floored, then raised to 1280 and 640.
//
// Source lines this test should catch:
//   - use Math.round instead of Math.floor for mainHeight (1366 x 640 then gives 447, not 446);
//   - drop the clamp to 70 (1280 x 640 then gives a filmstrip of 102, not 70);
//   - drop the clamp to the 1280 x 640 minimum (1000 x 500 then differs from the 1280 x 640 row).
import { describe, expect, it } from 'vitest';
import { SIDE_RESERVED_PX, computeLayoutSizes } from '../../src/view/layout-rules.js';

interface Row {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly centreWidth: number;
  readonly mainWidth: number;
  readonly mainHeight: number;
  readonly filmstripHeight: number;
  readonly timelineHeight: number;
}

const ROWS: readonly Row[] = [
  // The two budgets of the brief.
  { viewportWidth: 1366, viewportHeight: 640, centreWidth: 794, mainWidth: 794, mainHeight: 446, filmstripHeight: 54, timelineHeight: 96 },
  { viewportWidth: 1280, viewportHeight: 640, centreWidth: 708, mainWidth: 708, mainHeight: 398, filmstripHeight: 70, timelineHeight: 112 },
  // Widths in between: 768 / 16 x 9 = 432 exactly (filmstrip 68), and 764 gives 429.75, floored to 429 (filmstrip 71, clamped to 70).
  { viewportWidth: 1340, viewportHeight: 640, centreWidth: 768, mainWidth: 768, mainHeight: 432, filmstripHeight: 68, timelineHeight: 110 },
  { viewportWidth: 1336, viewportHeight: 640, centreWidth: 764, mainWidth: 764, mainHeight: 429, filmstripHeight: 70, timelineHeight: 112 },
  // A bigger window: column 1056, no cap needed (758 is under 886), filmstrip at its maximum.
  { viewportWidth: 1920, viewportHeight: 1080, centreWidth: 1348, mainWidth: 1348, mainHeight: 758, filmstripHeight: 70, timelineHeight: 112 },
  // A wide window at 640 high: the main view is capped at 446 and its width is round(446 x 16 / 9) = 793.
  { viewportWidth: 2560, viewportHeight: 640, centreWidth: 793, mainWidth: 793, mainHeight: 446, filmstripHeight: 54, timelineHeight: 96 },
  // One pixel wider than 1366: 795 x 9 / 16 = 447.19 would be 447, over the cap of 446, so the cap applies.
  { viewportWidth: 1367, viewportHeight: 640, centreWidth: 793, mainWidth: 793, mainHeight: 446, filmstripHeight: 54, timelineHeight: 96 },
  // Below the minimum the rule behaves as at 1280 x 640 (the page scrolls there).
  { viewportWidth: 1000, viewportHeight: 500, centreWidth: 708, mainWidth: 708, mainHeight: 398, filmstripHeight: 70, timelineHeight: 112 },
  { viewportWidth: 1279, viewportHeight: 639, centreWidth: 708, mainWidth: 708, mainHeight: 398, filmstripHeight: 70, timelineHeight: 112 },
  // Fractions are floored first.
  { viewportWidth: 1366.9, viewportHeight: 640.4, centreWidth: 794, mainWidth: 794, mainHeight: 446, filmstripHeight: 54, timelineHeight: 96 },
];

describe('the side columns', () => {
  it('reserve 572 px: two 12 px margins, the 244 px and 280 px rails and two 12 px gaps', () => {
    expect(SIDE_RESERVED_PX).toBe(572);
  });
});

describe('computeLayoutSizes: the hand-computed table', () => {
  it('matches every row (width, main view, filmstrip, timeline)', () => {
    const problems: string[] = [];
    for (const row of ROWS) {
      const got = computeLayoutSizes(row.viewportWidth, row.viewportHeight);
      const label = `${row.viewportWidth} x ${row.viewportHeight}`;
      const checks: ReadonlyArray<readonly [string, number, number]> = [
        ['centreWidth', got.centreWidth, row.centreWidth],
        ['mainWidth', got.mainWidth, row.mainWidth],
        ['mainHeight', got.mainHeight, row.mainHeight],
        ['filmstripHeight', got.filmstripHeight, row.filmstripHeight],
        ['timelineHeight', got.timelineHeight, row.timelineHeight],
      ];
      for (const [name, actual, expected] of checks) {
        if (actual !== expected) problems.push(`${label}: ${name} is ${actual}, expected ${expected}`);
      }
    }
    expect(problems, problems.join('; ')).toEqual([]);
  });
});

describe('computeLayoutSizes: every width from 1280 to 2600 at 640 high', () => {
  it('keeps 16:9 within 1 px, the filmstrip in 54 to 70, the timeline at filmstrip + 42, and nothing past the page', () => {
    const problems: string[] = [];
    for (let width = 1280; width <= 2600; width++) {
      const got = computeLayoutSizes(width, 640);
      const ideal = (got.mainWidth * 9) / 16;
      if (Math.abs(got.mainHeight - ideal) >= 1) problems.push(`width ${width}: main ${got.mainWidth} x ${got.mainHeight} is not 16:9 within 1 px`);
      if (got.centreWidth !== got.mainWidth) problems.push(`width ${width}: centre ${got.centreWidth} differs from main ${got.mainWidth}`);
      if (got.mainWidth > width - 572) problems.push(`width ${width}: main width ${got.mainWidth} is wider than ${width - 572}`);
      if (got.filmstripHeight < 54 || got.filmstripHeight > 70) problems.push(`width ${width}: filmstrip ${got.filmstripHeight} is outside 54 to 70`);
      if (got.timelineHeight !== got.filmstripHeight + 42) problems.push(`width ${width}: timeline ${got.timelineHeight} is not filmstrip + 42`);
      // Main view + timeline + the three 12 px gaps above and below them + the 10 px and 52 px of the Status_Block must leave the 12 px bottom margin: 640 - 12 = 628.
      const used = 12 + got.mainHeight + 12 + got.timelineHeight + 10 + 52;
      if (used > 628) problems.push(`width ${width}: the centre column needs ${used} px, over 628`);
    }
    expect(problems, problems.slice(0, 5).join('; ')).toEqual([]);
  });
});

describe('computeLayoutSizes: bad input', () => {
  it('throws an Error that names the value', () => {
    expect(() => computeLayoutSizes(Number.NaN, 640)).toThrow('NaN');
    expect(() => computeLayoutSizes(Infinity, 640)).toThrow('Infinity');
    expect(() => computeLayoutSizes(1366, Number.NEGATIVE_INFINITY)).toThrow('-Infinity');
    expect(() => computeLayoutSizes('x' as unknown as number, 640)).toThrow('x');
  });
});
