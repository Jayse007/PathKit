// Timeline text, ruler and pill rules (task 36.4.5a: design R5, Requirements 11.7, 12.2, 12.3, 17.16;
// Property 17). There was no test file for timeline-rules.ts before this task (design R12 expected an old
// "Frame 12 of 239 (0.40 s)" test to replace; none exists), so this file is new. Every expected value is written
// by hand, not read from the code under test.
//
// Source lines these tests should catch:
//   - use toFixed(1) for the seconds (pill[96] would be "Frame 96 · 3.2 s");
//   - put the frame number after the seconds, or drop the middle dot;
//   - let a ruler label sit under the playhead pill (the rulerLabelVisible rows);
//   - let the pill leave the track (the pillCentre rows).
import { describe, expect, it } from 'vitest';
import {
  PILL_WIDTH_PX,
  RULER_LABEL_MARGIN_PX,
  buildTimeTexts,
  pillCentre,
  rulerLabelVisible,
  rulerLabelWidthPx,
  rulerTicks,
} from '../../src/view/timeline-rules.js';

describe('buildTimeTexts: a shot of 240 frames', () => {
  const texts = buildTimeTexts(240);

  it('has one pill text and one readout text for every frame', () => {
    expect(texts.pill.length).toBe(240);
    expect(texts.readout.length).toBe(240);
  });

  it('pill texts: the frame number first, then the seconds with two decimals', () => {
    // seconds = frame / 30: 0, 96 / 30 = 3.2, 150 / 30 = 5, 239 / 30 = 7.9666...
    expect(texts.pill[0]).toBe('Frame 0 · 0.00 s');
    expect(texts.pill[96]).toBe('Frame 96 · 3.20 s');
    expect(texts.pill[150]).toBe('Frame 150 · 5.00 s');
    expect(texts.pill[239]).toBe('Frame 239 · 7.97 s');
  });

  it('readout texts: frame, a slash, the last frame, then the seconds', () => {
    expect(texts.readout[0]).toBe('0 / 239 · 0.00 s');
    expect(texts.readout[96]).toBe('96 / 239 · 3.20 s');
    expect(texts.readout[239]).toBe('239 / 239 · 7.97 s');
  });
});

describe('buildTimeTexts: every shot length from 60 to 600', () => {
  it('the frame number comes first, the seconds have exactly two decimals, the readout ends at the last frame', () => {
    const problems: string[] = [];
    for (let length = 60; length <= 600; length++) {
      const { pill, readout } = buildTimeTexts(length);
      if (pill.length !== length || readout.length !== length) {
        problems.push(`length ${length}: ${pill.length} pill texts and ${readout.length} readout texts`);
        continue;
      }
      const last = length - 1;
      for (const frame of [0, 1, Math.floor(last / 2), last]) {
        const pillMatch = /^Frame (\d+) · (\d+\.\d\d) s$/.exec(pill[frame] ?? '');
        if (pillMatch === null || Number(pillMatch[1]) !== frame) problems.push(`length ${length} frame ${frame}: pill "${pill[frame]}"`);
        const readoutMatch = /^(\d+) \/ (\d+) · (\d+\.\d\d) s$/.exec(readout[frame] ?? '');
        if (readoutMatch === null || Number(readoutMatch[1]) !== frame || Number(readoutMatch[2]) !== last) {
          problems.push(`length ${length} frame ${frame}: readout "${readout[frame]}"`);
        }
      }
    }
    expect(problems, problems.slice(0, 5).join('; ')).toEqual([]);
  });

  it('throws an Error naming the value for a length that is not a whole number of 1 or more', () => {
    expect(() => buildTimeTexts(0)).toThrow('0');
    expect(() => buildTimeTexts(1.5)).toThrow('1.5');
    expect(() => buildTimeTexts(Number.NaN)).toThrow('NaN');
  });
});

describe('rulerTicks', () => {
  it('a 240-frame shot (last frame 239): a tick every 15 frames, up to frame 225', () => {
    const ticks = rulerTicks(239);
    expect(ticks.map((t) => t.frame)).toEqual([0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225]);
  });

  it('labels only the multiples of 60 frames (every 2 s) with "N s"', () => {
    const labelled = rulerTicks(239).filter((t) => t.labelled);
    expect(labelled.map((t) => t.frame)).toEqual([0, 60, 120, 180]);
    expect(labelled.map((t) => t.label)).toEqual(['0 s', '2 s', '4 s', '6 s']);
  });

  it('a tick that is not labelled has an empty label', () => {
    for (const tick of rulerTicks(239)) {
      if (!tick.labelled && tick.label !== '') throw new Error(`frame ${tick.frame}: label "${tick.label}" on an unlabelled tick`);
    }
  });

  it('a 600-frame shot (last frame 599): 40 ticks, the last at 585, and a label "18 s" at 540', () => {
    const ticks = rulerTicks(599);
    expect(ticks.length).toBe(40);
    expect(ticks[ticks.length - 1]?.frame).toBe(585);
    expect(ticks.find((t) => t.frame === 540)?.label).toBe('18 s');
  });

  it('a tick on the last frame itself is kept (last frame 240 gives a tick at 240 labelled "8 s")', () => {
    const ticks = rulerTicks(240);
    expect(ticks[ticks.length - 1]?.frame).toBe(240);
    expect(ticks[ticks.length - 1]?.label).toBe('8 s');
  });

  it('throws an Error naming the value for a last frame that is not a whole number of 0 or more', () => {
    expect(() => rulerTicks(-1)).toThrow('-1');
    expect(() => rulerTicks(2.5)).toThrow('2.5');
    expect(() => rulerTicks(Number.NaN)).toThrow('NaN');
  });
});

describe('rulerLabelWidthPx and rulerLabelVisible', () => {
  it('estimates 7 px per character (no measuring in the frame path)', () => {
    expect(rulerLabelWidthPx('0 s')).toBe(21);
    expect(rulerLabelWidthPx('18 s')).toBe(28);
    expect(rulerLabelWidthPx('')).toBe(0);
  });

  it('the pill is 116 px wide and a label is kept 4 px clear of it', () => {
    expect(PILL_WIDTH_PX).toBe(116);
    expect(RULER_LABEL_MARGIN_PX).toBe(4);
  });

  // The label is 40 px wide, from x = 100 to 140. The widened box is 4 px more on each side.
  it('is hidden when a pill overlaps the label', () => {
    expect(rulerLabelVisible(100, 40, 120, 116, 4)).toBe(false); // the pill starts inside the label
    expect(rulerLabelVisible(100, 40, 20, 116, 4)).toBe(false); // the pill ends inside the label (20 to 136)
    expect(rulerLabelVisible(100, 40, 90, 10, 4)).toBe(false); // a narrow pill that straddles the label start
  });

  it('is hidden when the gap to the pill is the margin or less, visible when it is more', () => {
    expect(rulerLabelVisible(100, 40, 144, 116, 4)).toBe(false); // gap 4 from the label end (140) to the pill start (144)
    expect(rulerLabelVisible(100, 40, 145, 116, 4)).toBe(true); // gap 5
    expect(rulerLabelVisible(100, 40, -20, 116, 4)).toBe(false); // the pill is -20 to 96: gap 4 before the label start
    expect(rulerLabelVisible(100, 40, -21, 116, 4)).toBe(true); // the pill is -21 to 95: gap 5
  });

  it('is visible when the pill is far away', () => {
    expect(rulerLabelVisible(100, 40, 400, 116, 4)).toBe(true);
    expect(rulerLabelVisible(500, 40, 0, 116, 4)).toBe(true);
  });

  it('throws an Error naming the value for a number that is not finite', () => {
    expect(() => rulerLabelVisible(Number.NaN, 40, 120, 116, 4)).toThrow('NaN');
    expect(() => rulerLabelVisible(100, 40, Infinity, 116, 4)).toThrow('Infinity');
  });
});

describe('pillCentre', () => {
  it('keeps the pill inside the track', () => {
    expect(pillCentre(300, 116, 624)).toBe(300); // inside: unchanged
    expect(pillCentre(0, 116, 624)).toBe(58); // at the left end: half the pill from the edge
    expect(pillCentre(50, 116, 624)).toBe(58);
    expect(pillCentre(624, 116, 624)).toBe(566); // at the right end: 624 - 58
    expect(pillCentre(700, 116, 624)).toBe(566);
    expect(pillCentre(-30, 116, 624)).toBe(58);
  });

  it('a track narrower than the pill gives the middle of the track', () => {
    expect(pillCentre(10, 116, 100)).toBe(50);
    expect(pillCentre(90, 116, 100)).toBe(50);
  });

  it('throws an Error naming the value for a number that is not finite', () => {
    expect(() => pillCentre(Number.NaN, 116, 624)).toThrow('NaN');
    expect(() => pillCentre(300, Infinity, 624)).toThrow('Infinity');
    expect(() => pillCentre(300, 116, Number.NaN)).toThrow('NaN');
  });
});
