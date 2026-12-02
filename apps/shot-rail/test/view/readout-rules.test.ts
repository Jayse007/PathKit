// The Readout's four rows (task 36.4.6a: design R7, Requirements 5.6, 6.5, 17.4, 17.17). There was no test file for
// readout-rules.ts before this task, so this file is new and tests only the functions this task adds. The expected
// strings are written by hand: the row texts from restyle-brief.md ("High angle · 20.6°", "Medium · 56%"), the
// tooltips from the wording of term-text.ts and the cut-offs of constants.ts (-10, 10, 60 degrees; 35, 70 percent).
//
// Source lines these tests should catch:
//   - format the elevation with two decimals ("20.60°");
//   - lose the capital letter of the label;
//   - give the Framing row the angle cut-offs, or drop the cut-off from a tooltip.
import { describe, expect, it } from 'vitest';
import {
  READOUT_LABELS,
  angleRowText,
  angleRowTooltip,
  fieldOfViewRowTooltip,
  framingRowText,
  framingRowTooltip,
  metresText,
} from '../../src/view/readout-rules.js';

// ---- task 36.4.6c (design R7): exactly four rows, no More, no notes --------------------------------------------
describe('the four Readout rows', () => {
  it('the labels are Angle, Framing, Field of view and Distance, and nothing else', () => {
    expect(READOUT_LABELS).toEqual({
      angle: 'Angle',
      framing: 'Framing',
      fieldOfView: 'Field of view',
      distance: 'Distance',
    });
  });

  it('the Distance value is the straight-line distance in metres with one decimal', () => {
    // 8.5 m for height 3.0 and distance 8.0: sqrt(8^2 + 3^2) = 8.544, shown as 8.5 m (85 tenths).
    expect(metresText(85, 1)).toBe('8.5 m');
    expect(metresText(0, 1)).toBe('0.0 m');
  });

  it('the Field of view tooltip is the explanation, the formula, then the vertical value', () => {
    // 35 mm: horizontal 54.4, vertical 32.3 (Requirement 4.3). The argument is the vertical value in tenths.
    expect(fieldOfViewRowTooltip(323)).toBe(
      'How much of the scene the lens sees, as an angle. Horizontal is side to side. Vertical is top to bottom. ' +
        "Field of view = 2 x atan(sensor size / (2 x focal length)), using this app's 36 x 20.25 mm frame. Vertical 32.3°.",
    );
  });

  it('the Field of view tooltip follows the vertical value', () => {
    expect(fieldOfViewRowTooltip(457)).toContain('Vertical 45.7°.');
    expect(fieldOfViewRowTooltip(136)).toContain('Vertical 13.6°.');
  });
});

describe('angleRowText: the label and the elevation', () => {
  // The second argument is the elevation as a whole number of tenths of a degree (valueKey(value, 1)).
  it('"High angle · 20.6°" for 206 tenths', () => {
    expect(angleRowText('high angle', 206)).toBe('High angle · 20.6°');
  });

  it('the other labels, with a capital first letter', () => {
    expect(angleRowText('low angle', -153)).toBe('Low angle · -15.3°');
    expect(angleRowText('eye level', 0)).toBe('Eye level · 0.0°');
    expect(angleRowText('eye level', 100)).toBe('Eye level · 10.0°');
    expect(angleRowText('overhead', 725)).toBe('Overhead · 72.5°');
  });
});

describe('framingRowText: the label and the fill', () => {
  // The second argument is the fill as a whole number of percent (valueKey(value, 0)).
  it('"Medium · 56%" for 56 percent', () => {
    expect(framingRowText('medium', 56)).toBe('Medium · 56%');
  });

  it('the other labels, with a capital first letter', () => {
    expect(framingRowText('close-up', 90)).toBe('Close-up · 90%');
    expect(framingRowText('wide', 12)).toBe('Wide · 12%');
    expect(framingRowText('wide', 0)).toBe('Wide · 0%');
  });
});

describe('angleRowTooltip: the explanation, then the cut-off in degrees', () => {
  it('low angle', () => {
    expect(angleRowTooltip('low angle')).toBe('The camera is below the subject and looks up at it. Cut-off: below -10°.');
  });

  it('eye level', () => {
    expect(angleRowTooltip('eye level')).toBe(
      'The camera is about level with the subject and looks straight at it. Cut-off: -10° to 10°.',
    );
  });

  it('high angle', () => {
    expect(angleRowTooltip('high angle')).toBe(
      'The camera is above the subject and looks down at it. Cut-off: above 10° up to 60°.',
    );
  });

  it('overhead', () => {
    expect(angleRowTooltip('overhead')).toBe(
      'The camera is far above the subject and looks steeply down. A true overhead is directly above. Cut-off: above 60°.',
    );
  });
});

describe('framingRowTooltip: the explanation, then the cut-off in percent', () => {
  it('close-up', () => {
    expect(framingRowTooltip('close-up')).toBe(
      'The subject fills most of the frame. For a person, about head and shoulders. Cut-off: above 70% fill.',
    );
  });

  it('medium', () => {
    expect(framingRowTooltip('medium')).toBe(
      'The subject is a middle size in the frame. For a person, about waist up. Cut-off: 35% to 70% fill.',
    );
  });

  it('wide', () => {
    expect(framingRowTooltip('wide')).toBe(
      'The whole subject is in the frame and looks small. For a person, the full body fits in. Cut-off: below 35% fill.',
    );
  });
});
