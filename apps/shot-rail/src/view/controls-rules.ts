// Controls rules (task 37.1): pure functions for the controls panel. No DOM, no Three.js, no I/O, so a test
// may import this file. It turns typed text into checked numbers, builds new RigSettings from old ones
// (never changing the old ones), and writes the key text shown beside each control.
//
// Units: bearing is in degrees here and in CameraSetting (bearingDeg), and the Shot_Builder converts it.
// Nothing in this file converts angles. Time is in whole frames.
//
// Ranges come from constants.ts. Bearing has no range: the design says bearing wraps and any real value is
// valid (sin and cos are periodic), so only "is a finite number" is checked.

import {
  CAMERA_HEIGHT_MAX,
  CAMERA_HEIGHT_MIN,
  CAMERA_IDS,
  CAMERA_RADIUS_MAX,
  CAMERA_RADIUS_MIN,
  FRAME_RATE,
  SHOT_LENGTH_MAX,
  SHOT_LENGTH_MIN,
} from '../logic/constants.js';
import { PRIMARY_KEYS } from '../logic/key-map.js';
import { presetOf } from '../logic/lens-zoom.js';
import type { KeyAction } from '../logic/key-map.js';
import type { ShotType } from '../logic/shot-builders.js';
import { validateShotLength } from '../logic/shot-length.js';
import type { CameraSetting, RigSettings } from './camera-rig.js';
import { addCamera } from './coverage-grid-rules.js';

// View-only values (not in the design's Named constants table).
export const BEARING_STEP_DEG = 1;
export const HEIGHT_STEP_M = 0.1;
export const DISTANCE_STEP_M = 0.5;
/** Decimal places of the seconds in the Shot_Length help line (trailing zeros are dropped). */
const SHOT_LENGTH_SECONDS_DECIMALS = 2;
/** Shown beside a number field. Number fields have no key in the key map; the arrow keys step them. */
export const FIELD_KEY_HINT = '(Up/Down)';
/** The Shot_Type that a camera other than the Main_Camera falls back to (Requirement 7.5). */
const FALLBACK_SHOT_TYPE: ShotType = 'orbit';
/** The shot type a newly added camera gets. Only the Main_Camera can be a rail shot. */
const ADDED_CAMERA_SHOT_TYPE: ShotType = 'orbit';

export type PlacementField = 'bearingDeg' | 'heightM' | 'horizontalDistanceM';

export interface FieldSpec {
  readonly field: PlacementField;
  readonly label: string;
  readonly unit: string;
  /** null means no limit on that side. */
  readonly min: number | null;
  readonly max: number | null;
  readonly step: number;
}

export const PLACEMENT_FIELDS: readonly FieldSpec[] = [
  { field: 'bearingDeg', label: 'Bearing', unit: 'degrees', min: null, max: null, step: BEARING_STEP_DEG },
  { field: 'heightM', label: 'Height', unit: 'm', min: CAMERA_HEIGHT_MIN, max: CAMERA_HEIGHT_MAX, step: HEIGHT_STEP_M },
  {
    field: 'horizontalDistanceM',
    label: 'Horizontal distance',
    unit: 'm',
    min: CAMERA_RADIUS_MIN,
    max: CAMERA_RADIUS_MAX,
    step: DISTANCE_STEP_M,
  },
];

/** The bearing slider runs one full turn. (Typed bearings had no limit; a slider cannot be unlimited.) */
export const BEARING_SLIDER_MIN_DEG = 0;
export const BEARING_SLIDER_MAX_DEG = 360;
/** Shown beside a placement slider, in the tooltip and the Hint line. The arrow keys step a focused slider natively. */
export const SLIDER_KEY_HINT = '(Arrow keys)';

/** One placement slider (Bearing, Height, Distance): its limits, its step and how its value is written. */
export interface SliderSpec {
  readonly field: PlacementField;
  /** The visible label. */
  readonly name: string;
  /** The accessible name of the slider (the same names the number boxes had). */
  readonly accessibleName: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Decimal places of the shown value: 0 for the bearing, 1 for the two lengths. */
  readonly decimals: number;
  readonly unit: 'degrees' | 'm';
}

export const PLACEMENT_SLIDERS: readonly SliderSpec[] = [
  {
    field: 'bearingDeg',
    name: 'Bearing',
    accessibleName: 'Bearing (degrees)',
    min: BEARING_SLIDER_MIN_DEG,
    max: BEARING_SLIDER_MAX_DEG,
    step: BEARING_STEP_DEG,
    decimals: 0,
    unit: 'degrees',
  },
  {
    field: 'heightM',
    name: 'Height',
    accessibleName: 'Height (m)',
    min: CAMERA_HEIGHT_MIN,
    max: CAMERA_HEIGHT_MAX,
    step: HEIGHT_STEP_M,
    decimals: 1,
    unit: 'm',
  },
  {
    field: 'horizontalDistanceM',
    name: 'Distance',
    accessibleName: 'Horizontal distance (m)',
    min: CAMERA_RADIUS_MIN,
    max: CAMERA_RADIUS_MAX,
    step: DISTANCE_STEP_M,
    decimals: 1,
    unit: 'm',
  },
];

/** The value rounded to the slider's decimals, as a clean number. Rounding a tiny negative gives -0, so it is cleaned too. */
function roundToDecimals(spec: SliderSpec, value: number): number {
  return Number(value.toFixed(spec.decimals)) + 0;
}

/** The value as shown beside the slider: "30°", "1.5 m", "-0.3 m". No trailing ".0" and never "-0". */
export function placementValueText(spec: SliderSpec, value: number): string {
  const text = String(roundToDecimals(spec, value));
  return spec.unit === 'degrees' ? `${text}°` : `${text} m`;
}

/** The value in words for a screen reader: "30 degrees", "1 metre", "minus 0.3 metres". */
export function placementSpokenText(spec: SliderSpec, value: number): string {
  const rounded = roundToDecimals(spec, value);
  const magnitude = String(Math.abs(rounded));
  const word = spec.unit === 'degrees' ? 'degree' : 'metre';
  const plural = magnitude === '1' ? '' : 's';
  return `${rounded < 0 ? 'minus ' : ''}${magnitude} ${word}${plural}`;
}

/**
 * The nearest step inside the slider's range, as a clean number. Steps are counted from the minimum. A value that is
 * not a finite number gives the minimum (a real slider never gives one; this is a safe answer).
 */
export function snapPlacementValue(spec: SliderSpec, raw: number): number {
  if (!Number.isFinite(raw)) return spec.min;
  const clamped = Math.min(spec.max, Math.max(spec.min, raw));
  const steps = Math.round((clamped - spec.min) / spec.step);
  return roundToDecimals(spec, spec.min + steps * spec.step);
}

export type ValueResult = { ok: true; value: number } | { ok: false; message: string };

/** Typed text to a number. Blank text and text that is not a finite number give NaN. */
export function parseTyped(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? NaN : Number(trimmed);
}

/** Checks typed text for one placement field. The message says what is wrong and what to type instead. */
export function checkPlacementValue(spec: FieldSpec, raw: string): ValueResult {
  const value = parseTyped(raw);
  const hasRange = spec.min !== null && spec.max !== null;
  const rangeText = hasRange ? ` from ${spec.min} to ${spec.max} ${spec.unit}` : ` in ${spec.unit}`;
  if (!Number.isFinite(value)) {
    return { ok: false, message: `${spec.label} must be a number${rangeText}, got "${raw}".` };
  }
  if (hasRange && (value < (spec.min as number) || value > (spec.max as number))) {
    return { ok: false, message: `${spec.label} must be a number${rangeText}, got ${value}.` };
  }
  return { ok: true, value };
}

/** Checks typed text for the Shot_Length with the logic module's own rule and message (60 to 600 frames). */
export function checkShotLengthText(raw: string): ValueResult {
  const result = validateShotLength(parseTyped(raw));
  return result.ok ? { ok: true, value: result.value } : { ok: false, message: result.message };
}

export type ChangeResult =
  | { ok: true; settings: RigSettings; message: string }
  | { ok: false; message: string };

function cameraIndex(settings: RigSettings, id: string): number {
  const index = settings.cameras.findIndex((c) => c.id === id);
  if (index < 0) throw new Error(`Camera "${id}" is not in the camera list.`);
  return index;
}

function withPlacement(c: CameraSetting, field: PlacementField, value: number): CameraSetting {
  switch (field) {
    case 'bearingDeg':
      return { ...c, bearingDeg: value };
    case 'heightM':
      return { ...c, heightM: value };
    case 'horizontalDistanceM':
      return { ...c, horizontalDistanceM: value };
  }
}

/** New settings with one placement value of one camera changed. The input is not changed. */
export function withPlacementValue(
  settings: RigSettings,
  cameraId: string,
  field: PlacementField,
  value: number,
): RigSettings {
  cameraIndex(settings, cameraId);
  return {
    ...settings,
    cameras: settings.cameras.map((c) => (c.id === cameraId ? withPlacement(c, field, value) : { ...c })),
  };
}

/**
 * New settings with one camera's Shot_Type changed. Only the Main_Camera can be a rail shot (push-in or
 * crane): for any other camera those two become orbit and the message says so (Requirement 7.5).
 * The message is '' when nothing was converted.
 */
export function withShotType(settings: RigSettings, cameraId: string, shotType: ShotType): { settings: RigSettings; message: string } {
  cameraIndex(settings, cameraId);
  const isRail = shotType === 'push-in' || shotType === 'crane';
  const converted = isRail && cameraId !== settings.mainCameraId;
  const applied: ShotType = converted ? FALLBACK_SHOT_TYPE : shotType;
  const message = converted ? `${cameraId} changed from ${shotType} to ${applied}. Only the main camera can be a rail shot.` : '';
  return {
    settings: {
      ...settings,
      cameras: settings.cameras.map((c) => (c.id === cameraId ? { ...c, shotType: applied } : { ...c })),
    },
    message,
  };
}

/** New settings with a different Shot_Length (the caller checks it first with checkShotLengthText). */
export function withShotLength(settings: RigSettings, frames: number): RigSettings {
  return { ...settings, shotLengthFrames: frames, cameras: settings.cameras.map((c) => ({ ...c })) };
}

/**
 * Adds one camera: the first unused id from CAMERA_IDS, copying the Main_Camera's placement and lens,
 * as an orbit shot. Refuses a seventh camera with CAMERA_LIMIT_MESSAGE (through addCamera).
 */
export function withAddedCamera(settings: RigSettings): ChangeResult {
  const room = addCamera(settings.cameras.length);
  if (!room.ok) return { ok: false, message: room.message };
  const used = new Set(settings.cameras.map((c) => c.id));
  const id = CAMERA_IDS.find((candidate) => !used.has(candidate));
  if (id === undefined) return { ok: false, message: 'No free camera id is left. Remove a camera first.' };
  const main = settings.cameras[cameraIndex(settings, settings.mainCameraId)];
  const added: CameraSetting = { ...main, id, shotType: ADDED_CAMERA_SHOT_TYPE };
  return {
    ok: true,
    settings: { ...settings, cameras: [...settings.cameras.map((c) => ({ ...c })), added] },
    message: `Added ${id} as an orbit camera, copied from ${main.id}. Select it to change its settings.`,
  };
}

/** Removes one camera. The Main_Camera cannot be removed: select another camera first. */
export function withRemovedCamera(settings: RigSettings, cameraId: string): ChangeResult {
  cameraIndex(settings, cameraId);
  if (cameraId === settings.mainCameraId) {
    return { ok: false, message: `${cameraId} is the main camera. Select another camera first, then remove ${cameraId}.` };
  }
  return {
    ok: true,
    settings: { ...settings, cameras: settings.cameras.filter((c) => c.id !== cameraId).map((c) => ({ ...c })) },
    message: `Removed ${cameraId}.`,
  };
}

/** A number as the User would write it: at most 3 decimals, no trailing zeros, no floating-point noise (0.30000000000000004 is 0.3). */
function numberText(value: number): string {
  return String(Number(value.toFixed(3)));
}

/**
 * The status line after settings changed, for a change whose caller gave no message of its own (a placement field, the
 * Shot_Length field and a Shot_Type square pass ''): it states the new value of whatever differs for the Main_Camera, in the
 * order bearing, height, horizontal distance, shot type, lens, then the shot length, for example "Height: 2.5 m." or "Bearing:
 * -45°. Shot length: 300 frames." When nothing differs it says "Nothing changed." so the Status line is never blank. It never
 * says where the Timeline is. The Main_Camera of `next` is compared with the camera of the same id in `previous`. Pure.
 */
export function settingsChangedMessage(previous: RigSettings, next: RigSettings): string {
  const parts: string[] = [];
  const before = previous.cameras.find((c) => c.id === next.mainCameraId);
  const after = next.cameras.find((c) => c.id === next.mainCameraId);
  if (before !== undefined && after !== undefined) {
    if (after.bearingDeg !== before.bearingDeg) parts.push(`Bearing: ${numberText(after.bearingDeg)}°.`);
    if (after.heightM !== before.heightM) parts.push(`Height: ${numberText(after.heightM)} m.`);
    if (after.horizontalDistanceM !== before.horizontalDistanceM) {
      parts.push(`Horizontal distance: ${numberText(after.horizontalDistanceM)} m.`);
    }
    if (after.shotType !== before.shotType) parts.push(`Shot type: ${after.shotType}.`);
    if (after.lensMm !== before.lensMm) parts.push(`Lens: ${numberText(after.lensMm)} mm.`);
  }
  if (next.shotLengthFrames !== previous.shotLengthFrames) parts.push(`Shot length: ${next.shotLengthFrames} frames.`);
  return parts.length === 0 ? 'Nothing changed.' : parts.join(' ');
}

/** The text of one key as shown to the User: ' ' is "Space", a letter is upper case, named keys stay as they are. */
export function keyText(key: string): string {
  if (key === ' ') return 'Space';
  return key.length === 1 ? key.toUpperCase() : key;
}

/** "(M)" for the primary key of an action; several actions give "(+ / -)". '' when an action has no key. */
export function keyHint(...actions: KeyAction[]): string {
  const texts: string[] = [];
  for (const action of actions) {
    const row = PRIMARY_KEYS.find((r) => r.action === action);
    if (row !== undefined) texts.push(keyText(row.key));
  }
  return texts.length === 0 ? '' : `(${texts.join(' / ')})`;
}

/**
 * The key of each action as it is written in a small key chip (design R3): "A", "L", "Space". Several actions are
 * joined with a space ("+ -"). An action with no key in the key map adds nothing. Pure.
 */
export function keyChipText(...actions: KeyAction[]): string {
  const texts: string[] = [];
  for (const action of actions) {
    const row = PRIMARY_KEYS.find((r) => r.action === action);
    if (row !== undefined) texts.push(keyText(row.key));
  }
  return texts.join(' ');
}

/** "Custom · 42 mm" beside the Lens header while the lens is between presets, otherwise ''. Pure. */
export function lensCustomText(lensMm: number): string {
  return presetOf(lensMm) === null ? `Custom · ${Math.round(lensMm)} mm` : '';
}

/** The accessible name of a camera chip, for example "cam-1, main camera, orbit". The chip itself shows the id only. */
export function cameraChipLabel(id: string, isMain: boolean, shotType: ShotType): string {
  return isMain ? `${id}, main camera, ${shotType}` : `${id}, ${shotType}`;
}

/** The tooltip of a camera chip, with the key of its slot (1 to 6): "Make cam-2 the main camera (2)". */
export function cameraChipTitle(id: string, isMain: boolean, slotIndex: number): string {
  const key = keyHint(slotAction(slotIndex));
  return isMain ? `${id} is the main camera ${key}` : `Make ${id} the main camera ${key}`;
}

/**
 * The one muted line under the Shot_Length field (design R3): "Whole number from 60 to 600. 240 frames last 8 s."
 * The seconds are frames / 30 with up to two decimals and no trailing zeros ("8", "3.33", "2.5"). Pure. The
 * caller passes a checked Shot_Length (checkShotLengthText first); a value that is not a whole number above 0
 * throws an Error naming it.
 */
export function shotLengthHelpText(frames: number): string {
  if (!Number.isInteger(frames) || frames <= 0) {
    throw new Error(`shotLengthHelpText: frames must be a whole number above 0, got ${String(frames)}`);
  }
  const seconds = Number((frames / FRAME_RATE).toFixed(SHOT_LENGTH_SECONDS_DECIMALS));
  return `Whole number from ${SHOT_LENGTH_MIN} to ${SHOT_LENGTH_MAX}. ${frames} frames last ${seconds} s.`;
}

/**
 * The help line for text typed in the Shot_Length field: the line for that value when the text is a valid
 * Shot_Length (the same check as the field uses, 60 to 600 whole frames), otherwise null, so the caller keeps the
 * last valid line ("an invalid or empty field keeps the last valid value"). Pure.
 */
export function shotLengthHelpForTyped(raw: string): string | null {
  const checked = checkShotLengthText(raw);
  return checked.ok ? shotLengthHelpText(checked.value) : null;
}

/**
 * A tooltip followed by the key text of a control that has no room for a key chip (Requirement 18.2), for
 * example "(Up/Down)". The Hint line copies the tooltip, so it shows the key too. An empty hint gives the
 * tooltip unchanged; an empty tooltip gives the hint alone.
 */
export function withKeyHint(tooltip: string, hint: string): string {
  if (hint === '') return tooltip;
  if (tooltip === '') return hint;
  return `${tooltip.trimEnd()} ${hint}`;
}

/** The select-slot action for the camera in list position `index` (0 to 5). */
export function slotAction(index: number): KeyAction {
  switch (index) {
    case 0:
      return 'select-slot-1';
    case 1:
      return 'select-slot-2';
    case 2:
      return 'select-slot-3';
    case 3:
      return 'select-slot-4';
    case 4:
      return 'select-slot-5';
    default:
      return 'select-slot-6';
  }
}
