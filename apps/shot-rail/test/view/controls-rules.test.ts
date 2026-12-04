/// <reference types="vite/client" />
// Controls text rules (task 36.4.3a: design R3, Requirements 8.8, 8.9, 18.1, 18.2). There was no test file for
// controls-rules.ts before this task, so this file is new and tests only the two functions this task adds.
// Every expected string is written by hand, not read from the code under test.
//
// Source lines these tests should catch:
//   - format 100 frames as "3.3 s" (toFixed(1)) or as "3.33333 s" (no rounding);
//   - drop the space between the tooltip and the key hint in withKeyHint;
//   - return the hint alone when the tooltip is not empty.
import { describe, expect, it } from 'vitest';
import {
  cameraChipLabel,
  cameraChipTitle,
  keyChipText,
  lensCustomText,
  PLACEMENT_SLIDERS,
  placementSpokenText,
  placementValueText,
  shotLengthHelpForTyped,
  shotLengthHelpText,
  snapPlacementValue,
  withKeyHint,
} from '../../src/view/controls-rules.js';
import indexHtml from '../../index.html?raw';

describe('shotLengthHelpText', () => {
  // frames / 30 seconds, up to two decimals, no trailing zeros: 240 / 30 = 8, 100 / 30 = 3.3333, 61 / 30 = 2.0333,
  // 65 / 30 = 2.1666, 75 / 30 = 2.5, 600 / 30 = 20, 60 / 30 = 2, 90 / 30 = 3.
  const rows: ReadonlyArray<readonly [number, string]> = [
    [240, 'Whole number from 60 to 600. 240 frames last 8 s.'],
    [60, 'Whole number from 60 to 600. 60 frames last 2 s.'],
    [90, 'Whole number from 60 to 600. 90 frames last 3 s.'],
    [100, 'Whole number from 60 to 600. 100 frames last 3.33 s.'],
    [61, 'Whole number from 60 to 600. 61 frames last 2.03 s.'],
    [65, 'Whole number from 60 to 600. 65 frames last 2.17 s.'],
    [75, 'Whole number from 60 to 600. 75 frames last 2.5 s.'],
    [600, 'Whole number from 60 to 600. 600 frames last 20 s.'],
  ];

  it('gives the range, the frames and the seconds for every row', () => {
    const problems: string[] = [];
    for (const [frames, expected] of rows) {
      const got = shotLengthHelpText(frames);
      if (got !== expected) problems.push(`${frames}: got "${got}", expected "${expected}"`);
    }
    expect(problems, problems.join('; ')).toEqual([]);
  });

  it('throws an Error naming the value for a frame count that is not a whole number above 0', () => {
    expect(() => shotLengthHelpText(Number.NaN)).toThrow('NaN');
    expect(() => shotLengthHelpText(Infinity)).toThrow('Infinity');
    expect(() => shotLengthHelpText(1.5)).toThrow('1.5');
    expect(() => shotLengthHelpText(0)).toThrow('0');
    expect(() => shotLengthHelpText(-30)).toThrow('-30');
  });
});

// ---- task 36.4.3b: the Angle-mode rail (design R3) ---------------------------------------------------------------

describe('keyChipText', () => {
  it('gives the key as it is written in a small chip, from the key map', () => {
    expect(keyChipText('mode-angle')).toBe('A');
    expect(keyChipText('mode-move')).toBe('M');
    expect(keyChipText('cycle-lens')).toBe('L');
    expect(keyChipText('cycle-shot-type')).toBe('S');
    expect(keyChipText('capture-frame')).toBe('C');
    expect(keyChipText('open-about')).toBe('?');
    expect(keyChipText('select-slot-1')).toBe('1');
    expect(keyChipText('select-slot-6')).toBe('6');
    expect(keyChipText('toggle-play')).toBe('Space');
  });

  it('joins several actions with a space', () => {
    expect(keyChipText('zoom-in', 'zoom-out')).toBe('+ -');
  });
});

describe('lensCustomText', () => {
  it('is empty on a preset lens', () => {
    expect(lensCustomText(24)).toBe('');
    expect(lensCustomText(35)).toBe('');
    expect(lensCustomText(50)).toBe('');
    expect(lensCustomText(85)).toBe('');
  });

  it('says Custom and the lens in whole millimetres between presets', () => {
    expect(lensCustomText(42)).toBe('Custom · 42 mm');
    expect(lensCustomText(41.6)).toBe('Custom · 42 mm');
    expect(lensCustomText(35.4)).toBe('Custom · 35 mm');
  });
});

describe('cameraChipLabel and cameraChipTitle', () => {
  it('names the camera, whether it is the main camera, and its shot type', () => {
    expect(cameraChipLabel('cam-1', true, 'orbit')).toBe('cam-1, main camera, orbit');
    expect(cameraChipLabel('cam-2', false, 'tracking')).toBe('cam-2, tracking');
  });

  it('puts the key of the slot (1 to 6) in the tooltip', () => {
    expect(cameraChipTitle('cam-2', false, 1)).toBe('Make cam-2 the main camera (2)');
    expect(cameraChipTitle('cam-1', true, 0)).toBe('cam-1 is the main camera (1)');
    expect(cameraChipTitle('cam-6', false, 5)).toBe('Make cam-6 the main camera (6)');
  });
});

// ---- task 36.4.3c: the Move-mode panel (design R3) ---------------------------------------------------------------

describe('shotLengthHelpForTyped', () => {
  it('gives the help line for typed text that is a valid Shot_Length', () => {
    expect(shotLengthHelpForTyped('240')).toBe('Whole number from 60 to 600. 240 frames last 8 s.');
    expect(shotLengthHelpForTyped(' 100 ')).toBe('Whole number from 60 to 600. 100 frames last 3.33 s.');
    expect(shotLengthHelpForTyped('60')).toBe('Whole number from 60 to 600. 60 frames last 2 s.');
    expect(shotLengthHelpForTyped('600')).toBe('Whole number from 60 to 600. 600 frames last 20 s.');
  });

  it('gives null for empty, out-of-range, fractional and non-numeric text, so the last valid line stays', () => {
    expect(shotLengthHelpForTyped('')).toBeNull();
    expect(shotLengthHelpForTyped('59')).toBeNull();
    expect(shotLengthHelpForTyped('601')).toBeNull();
    expect(shotLengthHelpForTyped('240.5')).toBeNull();
    expect(shotLengthHelpForTyped('abc')).toBeNull();
  });
});

describe('withKeyHint', () => {
  it('puts the key hint after the tooltip, after one space', () => {
    expect(withKeyHint('Bearing: the direction the camera stands, measured from north.', '(Up/Down)')).toBe(
      'Bearing: the direction the camera stands, measured from north. (Up/Down)',
    );
  });

  it('returns the tooltip unchanged when the hint is empty', () => {
    expect(withKeyHint('Load a ready-made shot.', '')).toBe('Load a ready-made shot.');
  });

  it('returns the hint alone when the tooltip is empty', () => {
    expect(withKeyHint('', '(Up/Down)')).toBe('(Up/Down)');
  });

  it('does not add a second space when the tooltip already ends with one', () => {
    expect(withKeyHint('Frames. ', '(Up/Down)')).toBe('Frames. (Up/Down)');
  });
});

// ---- task 58.1: the placement sliders (design R3, Requirements 7.2 and 18.2) -------------------------------------
// Every expected value below is written by hand and is not read from the constants in the code under test.
//
// Source lines these tests should catch (each one is named again at its test):
//   - PLACEMENT_SLIDERS: change a limit or a step, swap two entries, or drop an entry;
//   - placementValueText: remove the rounding to the slider's decimals, keep a trailing ".0", or let "-0" through;
//   - placementSpokenText: always write the plural, or write "-0.3" instead of "minus 0.3";
//   - snapPlacementValue: remove the clamp, remove the snap to the step, remove the rounding that cleans the number,
//     skip the non-finite check, or let "-0" through.

const [BEARING, HEIGHT, DISTANCE] = PLACEMENT_SLIDERS;

describe('PLACEMENT_SLIDERS', () => {
  // Catches: a changed min, max or step (for example height step 0.1 changed to 0.5), the Bearing max 360 changed to
  // 359, two entries swapped, or an entry removed (the length check).
  it('has exactly three entries, in order, with these limits and steps', () => {
    expect(PLACEMENT_SLIDERS).toHaveLength(3);
    const shown = PLACEMENT_SLIDERS.map((s) => ({ field: s.field, name: s.name, min: s.min, max: s.max, step: s.step }));
    expect(shown).toEqual([
      { field: 'bearingDeg', name: 'Bearing', min: 0, max: 360, step: 1 },
      { field: 'heightM', name: 'Height', min: -0.5, max: 40, step: 0.1 },
      { field: 'horizontalDistanceM', name: 'Distance', min: 3, max: 60, step: 0.5 },
    ]);
  });
});

describe('placementValueText', () => {
  // Catches: the "°" or " m" suffix changed or dropped.
  it('writes a bearing in degrees with the degree sign and no space', () => {
    expect(placementValueText(BEARING, 0)).toBe('0°');
    expect(placementValueText(BEARING, 30)).toBe('30°');
  });

  // Catches: removing the rounding to the slider's decimals (1.6000000000000001 would print in full); keeping a
  // trailing ".0" (2 would print "2.0 m"); building the number with toFixed and no clean-up.
  it('writes a height in metres, rounded to one decimal, with no trailing ".0"', () => {
    expect(placementValueText(HEIGHT, 1.5)).toBe('1.5 m');
    expect(placementValueText(HEIGHT, -0.3)).toBe('-0.3 m');
    expect(placementValueText(HEIGHT, 1.6000000000000001)).toBe('1.6 m');
    expect(placementValueText(HEIGHT, 2)).toBe('2 m');
  });

  // Catches: a wrong decimals value for Distance (0 would turn 8.5 into "9 m" or "8 m").
  it('writes a distance in metres, rounded to one decimal', () => {
    expect(placementValueText(DISTANCE, 8)).toBe('8 m');
    expect(placementValueText(DISTANCE, 8.5)).toBe('8.5 m');
  });

  // Catches: using toFixed text directly, so -0.04 prints "-0.0 m".
  it('never shows "-0"', () => {
    expect(placementValueText(HEIGHT, -0.04)).toBe('0 m');
    expect(placementValueText(HEIGHT, -0)).toBe('0 m');
  });
});

describe('placementSpokenText', () => {
  // Catches: always adding "s" (the "1 degree" case fails).
  it('speaks a bearing in degrees, singular for 1', () => {
    expect(placementSpokenText(BEARING, 30)).toBe('30 degrees');
    expect(placementSpokenText(BEARING, 1)).toBe('1 degree');
  });

  // Catches: always adding "s" ("1 metre"), or writing "-0.3 metres" instead of "minus 0.3 metres".
  it('speaks a height in metres, singular for 1, with "minus" for a negative value', () => {
    expect(placementSpokenText(HEIGHT, 1.5)).toBe('1.5 metres');
    expect(placementSpokenText(HEIGHT, 1)).toBe('1 metre');
    expect(placementSpokenText(HEIGHT, -0.3)).toBe('minus 0.3 metres');
  });

  // Catches: the unit word for a distance spelled "m" instead of "metres".
  it('speaks a distance in metres', () => {
    expect(placementSpokenText(DISTANCE, 8)).toBe('8 metres');
  });

  // Catches: testing the sign before rounding, so -0.04 is spoken as "minus 0 metres".
  it('never says "minus 0"', () => {
    expect(placementSpokenText(HEIGHT, -0.04)).toBe('0 metres');
  });
});

describe('snapPlacementValue', () => {
  // Catches: removing the snap to the step (30.4 stays 30.4); removing the clamp (360.4 and -5 stay); removing the
  // non-finite check (NaN comes back as NaN).
  it('snaps a bearing to a whole degree inside 0 to 360', () => {
    expect(snapPlacementValue(BEARING, 30.4)).toBe(30);
    expect(snapPlacementValue(BEARING, 359.6)).toBe(360);
    expect(snapPlacementValue(BEARING, 360.4)).toBe(360);
    expect(snapPlacementValue(BEARING, -5)).toBe(0);
    expect(snapPlacementValue(BEARING, Number.NaN)).toBe(0);
  });

  // Catches: removing the rounding to the decimals (1.6000000000000001 comes back unclean, or 0.1 steps from -0.5
  // give -0.09999999999999998); removing the clamp (41 and -1 stay).
  it('snaps a height to 0.1 m inside -0.5 to 40, as a clean number', () => {
    expect(snapPlacementValue(HEIGHT, 1.6000000000000001)).toBe(1.6);
    expect(snapPlacementValue(HEIGHT, 41)).toBe(40);
    expect(snapPlacementValue(HEIGHT, -1)).toBe(-0.5);
    expect(snapPlacementValue(HEIGHT, -0.06)).toBe(-0.1);
  });

  // Catches: removing the snap to the step (3.2 and 3.3 stay); removing the clamp (61 and 2 stay).
  it('snaps a distance to 0.5 m inside 3 to 60', () => {
    expect(snapPlacementValue(DISTANCE, 3.2)).toBe(3);
    expect(snapPlacementValue(DISTANCE, 3.3)).toBe(3.5);
    expect(snapPlacementValue(DISTANCE, 61)).toBe(60);
    expect(snapPlacementValue(DISTANCE, 2)).toBe(3);
  });

  // Catches: a value that is not a finite number returning NaN or an end other than the minimum.
  it('gives the slider minimum for a value that is not a finite number', () => {
    expect(snapPlacementValue(HEIGHT, Number.NaN)).toBe(-0.5);
    expect(snapPlacementValue(DISTANCE, Infinity)).toBe(3);
    expect(snapPlacementValue(DISTANCE, -Infinity)).toBe(3);
  });

  // Catches: skipping the "+ 0" clean-up, so a tiny negative result prints as -0 (Object.is(-0, 0) is false).
  it('never returns -0', () => {
    expect(snapPlacementValue(HEIGHT, -0.04)).toBe(0);
  });
});

// Task 60: "-0.3 m", "59.5 m" and "39.9 m" measure 47 px in the 14 px system font, so the value box must be wider than
// 46 px and must never wrap. The expected values below are written by hand.
describe('the slider value text stays on one line', () => {
  const ruleText = (): string => {
    const start = indexHtml.indexOf('.placement-row .placement-value');
    if (start < 0) return '';
    const end = indexHtml.indexOf('}', start);
    return end < 0 ? '' : indexHtml.slice(start, end);
  };

  // Source line it should catch: delete `white-space: nowrap;` from the `.placement-row .placement-value` rule.
  it('the value rule has white-space: nowrap', () => {
    expect(ruleText(), 'rule .placement-row .placement-value not found').not.toBe('');
    expect(ruleText()).toContain('white-space: nowrap');
  });

  // Source line it should catch: set the `flex` of the `.placement-row .placement-value` rule back to `0 0 46px`.
  it('the value box is 54 px wide', () => {
    expect(ruleText(), 'rule .placement-row .placement-value not found').not.toBe('');
    expect(ruleText()).toContain('flex: 0 0 54px');
  });
});
