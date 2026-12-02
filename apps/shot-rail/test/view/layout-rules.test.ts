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
import {
  MIN_VIEWPORT_HEIGHT_PX,
  MIN_VIEWPORT_WIDTH_PX,
  NOTICE_MIN_HEIGHT_PX,
  SIDE_RESERVED_PX,
  computeLayoutSizes,
  windowSizeNotice,
} from '../../src/view/layout-rules.js';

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

// ---- the small-window notice (task 36.4.2c, design R2, Requirement 17.19) ----
//
// Source lines the notice tests should catch:
//   - use MIN_VIEWPORT_HEIGHT_PX (640) instead of NOTICE_MIN_HEIGHT_PX in windowSizeNotice (1280 x 600 then gives text);
//   - write the window size as "H x W";
//   - forget to floor the size (1366.9 x 640.4 would print "1366.9 x 640.4").

/** The sentence of the design, worked by hand, with the real window size in the middle. */
const noticeFor = (size: string): string =>
  `This app works best in a desktop window of 1280 x 640 or larger. Your window is ${size}. Make the window larger, or zoom the page out (Ctrl and minus).`;

describe('the notice limits', () => {
  it('the layout minimum height stays 640, the notice starts under 600 and the minimum width is 1280', () => {
    expect(MIN_VIEWPORT_HEIGHT_PX).toBe(640);
    expect(NOTICE_MIN_HEIGHT_PX).toBe(600);
    expect(MIN_VIEWPORT_WIDTH_PX).toBe(1280);
  });
});

describe('windowSizeNotice: no notice', () => {
  it('is null at 1280 x 600, 1366 x 645, 1366 x 640 and 1366.9 x 640.4', () => {
    expect(windowSizeNotice(1280, 600)).toBeNull();
    expect(windowSizeNotice(1366, 645)).toBeNull();
    expect(windowSizeNotice(1366, 640)).toBeNull();
    expect(windowSizeNotice(1366.9, 640.4)).toBeNull();
  });

  it('is null between 600 and 639 px high when the window is wide enough (the page scrolls slightly, no notice)', () => {
    expect(windowSizeNotice(1500, 620)).toBeNull();
    expect(windowSizeNotice(1280, 639)).toBeNull();
  });

  it('is null for a big window', () => {
    expect(windowSizeNotice(2560, 1440)).toBeNull();
  });
});

describe('windowSizeNotice: a notice with the real window size', () => {
  it('1279 x 700 gives the sentence with "1279 x 700"', () => {
    expect(windowSizeNotice(1279, 700)).toBe(noticeFor('1279 x 700'));
  });

  it('1350 x 599 gives the sentence with "1350 x 599"', () => {
    expect(windowSizeNotice(1350, 599)).toBe(noticeFor('1350 x 599'));
  });

  it('1093 x 590 gives the sentence with "1093 x 590"', () => {
    expect(windowSizeNotice(1093, 590)).toBe(noticeFor('1093 x 590'));
  });

  it('floors fractions in the size it prints', () => {
    expect(windowSizeNotice(1279.9, 700.7)).toBe(noticeFor('1279 x 700'));
  });

  it('a window small in both ways gives one sentence', () => {
    expect(windowSizeNotice(800, 500)).toBe(noticeFor('800 x 500'));
  });

  it('the sentence names the 1280 x 640 size, says what to do, and mentions zooming out with Ctrl and minus', () => {
    const text = windowSizeNotice(1000, 600) ?? '';
    expect(text).toContain('1280 x 640');
    expect(text).toContain('Make the window larger');
    expect(text).toContain('Ctrl and minus');
  });
});

describe('windowSizeNotice: bad input', () => {
  it('throws an Error that names the value', () => {
    expect(() => windowSizeNotice(Number.NaN, 700)).toThrow('NaN');
    expect(() => windowSizeNotice(1366, Number.POSITIVE_INFINITY)).toThrow('Infinity');
    expect(() => windowSizeNotice(Number.NEGATIVE_INFINITY, 700)).toThrow('-Infinity');
    expect(() => windowSizeNotice('x' as unknown as number, 700)).toThrow('x');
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
