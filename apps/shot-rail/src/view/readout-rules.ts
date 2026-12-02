// Readout rules (task 38.1): pure data and formatting for the Readout. No DOM, no Three.js, no clock,
// so a test may import it. Every explanation, cut-off text and "commonly said" note comes from
// ../logic/term-text.ts. The only wording written here is the plain row labels, the two small prefixes
// ("Cut-off", "Source") and the units, listed below.

import type { AngleLabel, FramingLabel } from '../logic/labels.js';
import {
  ANGLE_TERMS,
  FRAMING_TERMS,
  MEASURE_TERMS,
  angleCutoffText,
  framingCutoffText,
} from '../logic/term-text.js';
import type { TermLine } from '../logic/term-text.js';

// Decimal places shown at the UI (values are kept at full precision inside).
export const ELEVATION_DECIMALS = 1; // degrees
export const FILL_DECIMALS = 0; // percent
export const FIELD_OF_VIEW_DECIMALS = 1; // degrees
export const DISTANCE_DECIMALS = 1; // metres

// Plain labels. These rows have no term line of their own for the label, so the label is plain.
export const READOUT_LABELS = {
  angle: 'Angle',
  elevation: 'Elevation',
  framing: 'Framing',
  fill: 'Fill',
  horizontalFieldOfView: 'Horizontal field of view',
  verticalFieldOfView: 'Vertical field of view',
  horizontalDistance: 'Horizontal distance',
  straightLineDistance: 'Straight-line distance',
} as const;

export const CUTOFF_PREFIX = 'Cut-off: ';
export const SOURCE_PREFIX = 'Source: ';
const DEGREE_UNIT = '°';
const PERCENT_UNIT = '%';
const METRE_UNIT = ' m';
const SOURCE_SEPARATOR = ', ';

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

/** "Source: id, id" for a note. The ids are rows of docs/sources.md. */
export function sourceLine(line: TermLine): string {
  return `${SOURCE_PREFIX}${line.sourceIds.join(SOURCE_SEPARATOR)}`;
}
