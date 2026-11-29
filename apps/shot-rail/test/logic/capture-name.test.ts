// Tests for src/logic/capture-name.ts (task 45.2). All expected values are written by hand.
//
// Source lines these tests should catch:
// - removing the character replacement (NOT_ALLOWED_RUN replace): "A/B: C  d" and "Café" would keep their symbols
// - not padding the frame (padStart of the digits): frame 120 would not be 0120, frame 0 would not be 0000
// - not trimming edge hyphens (the first EDGE_HYPHENS replace): "  --Hello--  " would keep its hyphens
// - not trimming the hyphen left after cutting to 60 (the second EDGE_HYPHENS replace): 59 "a", space, "b" would end in "-"
// - removing the HYPHEN_RUN replace: "Push - pull" would give push---pull
// - removing the first EDGE_HYPHENS replace: the leading hyphen would be counted in the 60-character cut and the name would end with 59 "a" instead of 60
// - not padding the date parts (pad in customShotName): 5 January 03:04:09 would lose its zeros

import { describe, expect, it } from 'vitest';
import { captureFileName, customShotName } from '../../src/logic/capture-name.js';

describe('captureFileName', () => {
  it.each([
    ['Orbit around the car', 120, 'shot-orbit-around-the-car-frame-0120.png'],
    ['Orbit around the car', 0, 'shot-orbit-around-the-car-frame-0000.png'],
    ['Crane up', 599, 'shot-crane-up-frame-0599.png'],
    ['A/B: C  d', 7, 'shot-a-b-c-d-frame-0007.png'],
    ['', 120, 'shot-frame-0120.png'],
    ['///', 5, 'shot-frame-0005.png'],
    ['Caf\u00e9', 12, 'shot-caf-frame-0012.png'],
    ['x', 10000, 'shot-x-frame-10000.png'],
    ['  --Hello--  ', 3, 'shot-hello-frame-0003.png'],
    ['Push - pull', 1, 'shot-push-pull-frame-0001.png'],
  ])('captureFileName(%j, %j) gives %s', (name, frame, file) => {
    expect(captureFileName(name, frame)).toBe(file);
  });

  it('cuts a long name to 60 characters', () => {
    expect(captureFileName('a'.repeat(70), 1)).toBe(`shot-${'a'.repeat(60)}-frame-0001.png`);
  });

  it('drops the hyphen that is left at the end after the cut to 60', () => {
    expect(captureFileName('a'.repeat(59) + ' b', 1)).toBe(`shot-${'a'.repeat(59)}-frame-0001.png`);
  });

  it('does not count leading hyphens towards the cut to 60', () => {
    expect(captureFileName('-----' + 'a'.repeat(70), 1)).toBe(`shot-${'a'.repeat(60)}-frame-0001.png`);
  });

  it.each([-1, 1.5, NaN])('throws for the frame %j', (bad) => {
    expect(() => captureFileName('x', bad)).toThrow(/captureFileName/);
  });

  it('throws when the shot name is not a string', () => {
    expect(() => captureFileName(5 as unknown as string, 1)).toThrow(/captureFileName/);
  });
});

describe('customShotName', () => {
  it('gives the local date and time of 28 November 2026 15:17:32', () => {
    expect(customShotName(new Date(2026, 10, 28, 15, 17, 32))).toBe('custom-shot-20261128-151732');
  });

  it('pads month, day, hour, minute and second to two digits', () => {
    expect(customShotName(new Date(2026, 0, 5, 3, 4, 9))).toBe('custom-shot-20260105-030409');
  });

  it('makes a file name that keeps the whole name', () => {
    expect(captureFileName(customShotName(new Date(2026, 10, 28, 15, 17, 32)), 143)).toBe(
      'shot-custom-shot-20261128-151732-frame-0143.png',
    );
  });

  it('throws for an invalid Date', () => {
    expect(() => customShotName(new Date(NaN))).toThrow(/customShotName/);
  });
});
