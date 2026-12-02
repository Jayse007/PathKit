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
  shotLengthHelpForTyped,
  shotLengthHelpText,
  withKeyHint,
} from '../../src/view/controls-rules.js';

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
