// The Motion_Check_Button's text and look (task 36.4.6a: design R6, Requirements 9.5, 9.6, 9.7, 17.4). The
// expected strings are written by hand from restyle-brief.md section 6: "Motion check · 2 findings", and with no
// findings "Motion check · no findings" with a strong (not warning) border and no diamond.
//
// Source lines this test should catch:
//   - drop the singular ("1 findings");
//   - show the diamond with no findings;
//   - forget the failed state (a check that could not run looks like "no findings", which would hide a failure).
import { describe, expect, it } from 'vitest';
import { motionCheckButtonState } from '../../src/view/motion-check-button-rules.js';

describe('motionCheckButtonState: a check that ran', () => {
  it('two findings: the plural, a warning border and a diamond', () => {
    expect(motionCheckButtonState(2, false)).toEqual({ text: 'Motion check · 2 findings', showDiamond: true });
  });

  it('one finding: the singular, a warning border and a diamond', () => {
    expect(motionCheckButtonState(1, false)).toEqual({ text: 'Motion check · 1 finding', showDiamond: true });
  });

  it('no findings: "no findings", the strong border and no diamond', () => {
    expect(motionCheckButtonState(0, false)).toEqual({ text: 'Motion check · no findings', showDiamond: false });
  });

  it('many findings: the count is written as it is', () => {
    expect(motionCheckButtonState(12, false).text).toBe('Motion check · 12 findings');
  });
});

describe('motionCheckButtonState: a check that could not run (Requirement 9.8)', () => {
  it('says so and shows the diamond, whatever the count', () => {
    expect(motionCheckButtonState(0, true)).toEqual({ text: 'Motion check · could not run', showDiamond: true });
    expect(motionCheckButtonState(3, true)).toEqual({ text: 'Motion check · could not run', showDiamond: true });
  });
});

describe('motionCheckButtonState: bad input', () => {
  it('throws an Error naming the value for a count that is not a whole number of 0 or more', () => {
    expect(() => motionCheckButtonState(-1, false)).toThrow('-1');
    expect(() => motionCheckButtonState(1.5, false)).toThrow('1.5');
    expect(() => motionCheckButtonState(Number.NaN, false)).toThrow('NaN');
  });
});
