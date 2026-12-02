// Controls text rules (task 36.4.3a: design R3, Requirements 8.8, 8.9, 18.1, 18.2). There was no test file for
// controls-rules.ts before this task, so this file is new and tests only the two functions this task adds.
// Every expected string is written by hand, not read from the code under test.
//
// Source lines these tests should catch:
//   - format 100 frames as "3.3 s" (toFixed(1)) or as "3.33333 s" (no rounding);
//   - drop the space between the tooltip and the key hint in withKeyHint;
//   - return the hint alone when the tooltip is not empty.
import { describe, expect, it } from 'vitest';
import { shotLengthHelpText, withKeyHint } from '../../src/view/controls-rules.js';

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
