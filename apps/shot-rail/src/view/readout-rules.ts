// Readout rules (task 38.1, rewritten in 36.4.6c): pure data and formatting for the Readout's four rows. No DOM,
// no Three.js, no clock, so a test may import it. Every explanation and cut-off text comes from
// ../logic/term-text.ts. The only wording written here is the four row labels, the small prefixes ("Cut-off",
// "Vertical") and the units, listed below. The "commonly said" notes are in the About panel (about-panel-rules.ts).

import type { AngleLabel, FramingLabel } from '../logic/labels.js';
import {
  ANGLE_TERMS,
  FRAMING_TERMS,
  MEASURE_TERMS,
  angleCutoffText,
  framingCutoffText,
} from '../logic/term-text.js';

// Decimal places shown at the UI (values are kept at full precision inside).
export const ELEVATION_DECIMALS = 1; // degrees
export const FILL_DECIMALS = 0; // percent
export const FIELD_OF_VIEW_DECIMALS = 1; // degrees
export const DISTANCE_DECIMALS = 1; // metres

// The four rows (design R7). The Angle row also holds the elevation, the Framing row the fill, the Field of view row
// the horizontal value (the vertical one is in its tooltip) and the Distance row the Straight_Line_Distance.
export const READOUT_LABELS = {
  angle: 'Angle',
  framing: 'Framing',
  fieldOfView: 'Field of view',
  distance: 'Distance',
} as const;

export const CUTOFF_PREFIX = 'Cut-off: ';
const VERTICAL_PREFIX = 'Vertical ';
const DEGREE_UNIT = '°';
const PERCENT_UNIT = '%';
const METRE_UNIT = ' m';

/**
 * The hover and focus line for the field of view rows: the term line, then the formula line.
 * Both come from term-text.ts; they are only joined here.
 */
export const FIELD_OF_VIEW_TITLE = `${MEASURE_TERMS.fieldOfView.text} ${MEASURE_TERMS.fieldOfViewFormula.text}`;

/** `value` rounded to `decimals`, as a whole number (value x 10^decimals). Compare keys to see if the shown text changes. */
export function valueKey(value: number, decimals: number): number {
  return Math.round(value * Math.pow(10, decimals));
}

/** Text of a key made by valueKey, with `decimals` places and no sign on zero ("0.0", never "-0.0"). */
export function keyText(key: number, decimals: number): string {
  return (key / Math.pow(10, decimals)).toFixed(decimals);
}

export function degreesText(key: number, decimals: number): string {
  return `${keyText(key, decimals)}${DEGREE_UNIT}`;
}

export function percentText(key: number, decimals: number): string {
  return `${keyText(key, decimals)}${PERCENT_UNIT}`;
}

export function metresText(key: number, decimals: number): string {
  return `${keyText(key, decimals)}${METRE_UNIT}`;
}

// ---- task 36.4.6a (design R7): the four Readout rows ---------------------------------------------------------

const ROW_SEPARATOR = ' \u00b7 '; // a middle dot between the label and the number

function capitalised(text: string): string {
  return text === '' ? text : text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The Angle row: the Angle_Label with a capital letter, a middle dot, and the elevation in degrees with one decimal,
 * for example "High angle · 20.6°". `elevationKey` is the elevation as a whole number of tenths of a degree
 * (valueKey(elevationDeg, ELEVATION_DECIMALS)), so the text only changes when the shown number does.
 */
export function angleRowText(label: AngleLabel, elevationKey: number): string {
  return `${capitalised(label)}${ROW_SEPARATOR}${degreesText(elevationKey, ELEVATION_DECIMALS)}`;
}

/**
 * The Framing row: the Framing_Label with a capital letter, a middle dot, and the fill in whole percent, for example
 * "Medium · 56%". `fillKey` is the fill as a whole number of percent (valueKey(fillPercent, FILL_DECIMALS)).
 */
export function framingRowText(label: FramingLabel, fillKey: number): string {
  return `${capitalised(label)}${ROW_SEPARATOR}${percentText(fillKey, FILL_DECIMALS)}`;
}

/**
 * The tooltip of the Angle row (Requirement 5.6): the explanation of the label, then its cut-off in degrees, for
 * example "The camera is above the subject and looks down at it. Cut-off: above 10° up to 60°." The Hint line copies it.
 */
export function angleRowTooltip(label: AngleLabel): string {
  return `${ANGLE_TERMS[label].text} ${cutoffLine(angleCutoffText(label))}.`;
}

/** The tooltip of the Framing row (Requirement 6.5): the explanation of the label, then its cut-off in percent. */
export function framingRowTooltip(label: FramingLabel): string {
  return `${FRAMING_TERMS[label].text} ${cutoffLine(framingCutoffText(label))}.`;
}

/** "Cut-off: <text>", where text is angleCutoffText or framingCutoffText. */
export function cutoffLine(cutoff: string): string {
  return `${CUTOFF_PREFIX}${cutoff}`;
}

/**
 * The tooltip of the Field of view row (design R7): the field-of-view explanation and its formula, then the vertical
 * value, for example "... Vertical 32.3°." `verticalKey` is the vertical field of view as a whole number of tenths of a
 * degree (valueKey(verticalDeg, FIELD_OF_VIEW_DECIMALS)). It changes only when the lens changes.
 */
export function fieldOfViewRowTooltip(verticalKey: number): string {
  return `${FIELD_OF_VIEW_TITLE} ${VERTICAL_PREFIX}${degreesText(verticalKey, FIELD_OF_VIEW_DECIMALS)}.`;
}
