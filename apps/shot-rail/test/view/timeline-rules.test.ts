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
import { SHOT_LENGTH_MAX } from '../../src/logic/constants.js';
import {
  DRAG_THRESHOLD_PX,
  PILL_WIDTH_PX,
  RULER_LABEL_MARGIN_PX,
  buildTimeTexts,
  dragExceedsThreshold,
  frameAtPosition,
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
  // Measured in a real browser (Chromium, 12 px system font): a label like "0 s" is about 17 px wide, about 5.8 px
  // a character. The rule uses 6 px a character (task 36.4.5b follow-up; it was 7).
  it('estimates 6 px per character (no measuring in the frame path)', () => {
    expect(rulerLabelWidthPx('0 s')).toBe(18);
    expect(rulerLabelWidthPx('18 s')).toBe(24);
    expect(rulerLabelWidthPx('')).toBe(0);
  });

  it('the pill is 128 px wide and a label is kept 4 px clear of it', () => {
    expect(PILL_WIDTH_PX).toBe(128);
    expect(RULER_LABEL_MARGIN_PX).toBe(4);
  });

  // The label is 40 px wide, from x = 100 to 140. The widened box is 4 px more on each side.
  it('is hidden when a pill overlaps the label', () => {
    expect(rulerLabelVisible(100, 40, 120, 116, 4)).toBe(false); // the pill starts inside the label
    expect(rulerLabelVisible(100, 40, 20, 116, 4)).toBe(false); // the pill ends inside the label (20 to 136)
    expect(rulerLabelVisible(100, 40, 90, 10, 4)).toBe(false); // a narrow pill that straddles the label start
  });

  // These rows pass their own numbers for the pill (a 116 px box): the rule does not depend on PILL_WIDTH_PX.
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

describe('the widest pill text fits the pill', () => {
  // The longest shot is SHOT_LENGTH_MAX = 600 frames (last frame 599), and its last text is "Frame 599 · 19.97 s".
  // Measured in a real browser (Chromium, 12 px bold system font): that text is 112 px wide, and the pill has 6 px of
  // padding on each side, so the text area is PILL_WIDTH_PX - 12 = 116 px. The check below is a plain length check
  // with 6 px a character (the corrected estimate; the real figure is about 5.9). With 7 px a character it could
  // never pass: 19 characters would be 133 px.
  it('the longest text of a 600-frame shot is at most (PILL_WIDTH_PX - 12) / 6 characters', () => {
    const { pill, readout } = buildTimeTexts(SHOT_LENGTH_MAX);
    // Only the LENGTH is asserted: every frame from 300 to 599 has a text of the same 19 characters, so which text a
    // loop finds first is not meaningful (an earlier version of this test asserted the text and failed on frame 300).
    let longestLength = 0;
    for (const text of pill) if (text.length > longestLength) longestLength = text.length;
    expect(longestLength).toBe(19);
    expect('Frame 599 · 19.97 s'.length).toBe(longestLength);
    expect(pill[SHOT_LENGTH_MAX - 1]?.length).toBe(longestLength);
    expect(longestLength).toBeLessThanOrEqual((PILL_WIDTH_PX - 12) / 6);
    // The readout pill under the transport is a different box (132 px wide): its longest text is no longer.
    let longestReadoutLength = 0;
    for (const text of readout) if (text.length > longestReadoutLength) longestReadoutLength = text.length;
    expect(longestReadoutLength).toBeLessThanOrEqual(longestLength);
  });

  it('the measured 112 px of the longest text fits the 116 px text area', () => {
    const MEASURED_LONGEST_TEXT_PX = 112; // measured, Chromium, 12 px bold system font
    expect(MEASURED_LONGEST_TEXT_PX).toBeLessThanOrEqual(PILL_WIDTH_PX - 12);
  });
});

describe('pillCentre with the real pill width', () => {
  it('keeps the whole pill inside the track at the first and the last frame, for the two track widths', () => {
    // Tracks: the centre column is 794 wide at 1366 and 708 at 1280; the track is 170 px narrower (transport 132 + gap 12 + 26 margin of the panel).
    for (const trackWidth of [624, 538]) {
      const last = 239;
      const problems: string[] = [];
      for (let frame = 0; frame <= last; frame++) {
        const x = (frame / last) * trackWidth;
        const centre = pillCentre(x, PILL_WIDTH_PX, trackWidth);
        const left = centre - PILL_WIDTH_PX / 2;
        if (left < 0 || left + PILL_WIDTH_PX > trackWidth) problems.push(`track ${trackWidth} frame ${frame}: pill from ${left}`);
      }
      expect(problems, problems.slice(0, 3).join('; ')).toEqual([]);
    }
  });

  it('frame 0 puts the pill at the left end and the last frame at the right end', () => {
    expect(pillCentre(0, PILL_WIDTH_PX, 624)).toBe(64);
    expect(pillCentre(624, PILL_WIDTH_PX, 624)).toBe(560);
  });
});

// ---- task 36.4.5c: pointer scrubbing on the filmstrip --------------------------------------------------------

describe('frameAtPosition: the pointer position along the filmstrip to a whole frame', () => {
  it('maps the two ends and the middle of a 624 px track in a 240-frame shot (last frame 239)', () => {
    expect(frameAtPosition(0, 624, 239)).toBe(0);
    expect(frameAtPosition(624, 624, 239)).toBe(239);
    expect(frameAtPosition(312, 624, 239)).toBe(120); // 0.5 x 239 = 119.5, rounded
    expect(frameAtPosition(156, 624, 239)).toBe(60); // a quarter: 59.75
  });

  it('is clamped: left of the track is frame 0, right of it is the last frame', () => {
    expect(frameAtPosition(-10, 624, 239)).toBe(0);
    expect(frameAtPosition(700, 624, 239)).toBe(239);
  });

  it('steps by one frame about every 2.6 px (624 / 239)', () => {
    expect(frameAtPosition(1, 624, 239)).toBe(0); // 0.38
    expect(frameAtPosition(2, 624, 239)).toBe(1); // 0.77
  });

  it('a one-frame shot (last frame 0) is always frame 0', () => {
    expect(frameAtPosition(0, 624, 0)).toBe(0);
    expect(frameAtPosition(300, 624, 0)).toBe(0);
  });

  it('never returns a fraction or -0', () => {
    for (let x = -5; x <= 630; x++) {
      const frame = frameAtPosition(x, 624, 239);
      if (!Number.isInteger(frame) || Object.is(frame, -0) || frame < 0 || frame > 239) throw new Error(`x ${x}: frame ${frame}`);
    }
  });

  it('throws an Error naming the value for a position or width that is not usable', () => {
    expect(() => frameAtPosition(Number.NaN, 624, 239)).toThrow('NaN');
    expect(() => frameAtPosition(10, 0, 239)).toThrow('0');
    expect(() => frameAtPosition(10, 624, -1)).toThrow('-1');
  });
});

describe('dragExceedsThreshold: a press that moves more than 4 px is a drag', () => {
  it('the threshold is 4 px', () => {
    expect(DRAG_THRESHOLD_PX).toBe(4);
  });

  it('is false for a movement of 4 px or less and true for more, in both directions', () => {
    expect(dragExceedsThreshold(100, 100)).toBe(false);
    expect(dragExceedsThreshold(100, 104)).toBe(false);
    expect(dragExceedsThreshold(100, 105)).toBe(true);
    expect(dragExceedsThreshold(100, 96)).toBe(false);
    expect(dragExceedsThreshold(100, 95)).toBe(true);
  });

  it('throws an Error naming the value for a position that is not finite', () => {
    expect(() => dragExceedsThreshold(Number.NaN, 100)).toThrow('NaN');
    expect(() => dragExceedsThreshold(100, Infinity)).toThrow('Infinity');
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
