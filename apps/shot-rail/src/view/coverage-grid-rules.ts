// Pure rules for the Coverage_Grid: when to redraw, whether a camera may be added,
// and which camera a click selects. No Three.js, no DOM, no I/O, no clock.

import { MAX_CAMERAS, PLAYBACK_RATE_GRID } from '../logic/constants.js';
import type { AngleLabel, FramingLabel } from '../logic/labels.js';
import type { ShotType } from '../logic/shot-builders.js';

/** The two app modes. The grid is drawn only in Angle mode. */
export type GridMode = 'angle' | 'move';

/** Milliseconds between grid redraws while the Timeline plays (100 ms at 10 Hz). */
export const GRID_REFRESH_INTERVAL_MS = 1000 / PLAYBACK_RATE_GRID;

/**
 * Decide whether the grid must be redrawn now.
 * - Outside Angle mode: never.
 * - Something changed: yes.
 * - Playing: yes once `msSinceLast` reaches the refresh interval.
 * - Nothing changed and stopped: no.
 */
export function shouldRenderGrid(
  mode: GridMode,
  changed: boolean,
  playing: boolean,
  msSinceLast: number,
): boolean {
  if (mode !== 'angle') return false;
  if (changed) return true;
  if (playing) return msSinceLast >= GRID_REFRESH_INTERVAL_MS;
  return false;
}

export type AddCameraResult =
  | { ok: true; count: number }
  | { ok: false; count: number; message: string };

/** Message shown when a seventh camera is refused. States the limit. */
export const CAMERA_LIMIT_MESSAGE = `At most ${MAX_CAMERAS} cameras are allowed. Remove one before adding another.`;

/**
 * Try to add one camera to a list that holds `count` cameras.
 * Refuses when the list is already at the limit; `count` is then returned unchanged.
 */
export function addCamera(count: number): AddCameraResult {
  if (count >= MAX_CAMERAS) {
    return { ok: false, count, message: CAMERA_LIMIT_MESSAGE };
  }
  return { ok: true, count: count + 1 };
}

// ---- task 36.4.7a (design R7): the six places of the Camera views and the texts of a tile ------------------------

/** The Camera views have six places: the cameras, then the Add tile, then empty slots. It is the camera limit. */
export const TILE_SLOT_COUNT = MAX_CAMERAS;

export interface TileSlots {
  /** Whether the Add tile is shown: only while another camera can still be added. */
  readonly add: boolean;
  /** How many dashed empty slots fill the places that are left. */
  readonly empty: number;
}

/**
 * What follows the camera tiles. `cameraCount` is the number of cameras (0 to 6). The Add tile takes the next place
 * while the count is under the limit; empty slots take the rest. With six cameras all six places are cameras, so
 * there is no Add tile. Throws an Error naming the value for a count that is not a whole number from 0 to 6.
 */
export function tileSlots(cameraCount: number): TileSlots {
  if (!Number.isInteger(cameraCount) || cameraCount < 0 || cameraCount > TILE_SLOT_COUNT) {
    throw new Error(`tileSlots: cameraCount must be a whole number from 0 to ${TILE_SLOT_COUNT}, got ${String(cameraCount)}`);
  }
  const add = cameraCount < TILE_SLOT_COUNT;
  return { add, empty: TILE_SLOT_COUNT - cameraCount - (add ? 1 : 0) };
}

/** The accessible name of a tile: "cam-1, high angle, medium", then ", main camera" for the Main_Camera. */
export function tileAriaLabel(id: string, angle: AngleLabel, framing: FramingLabel, isMain: boolean): string {
  return `${id}, ${angle}, ${framing}${isMain ? ', main camera' : ''}`;
}

const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The tooltip of a tile, copied into the Hint line: "cam-1: High angle · Medium". */
export function tileTitle(id: string, angle: AngleLabel, framing: FramingLabel): string {
  return `${id}: ${capitalised(angle)} \u00b7 ${capitalised(framing)}`;
}

/**
 * The status line after a camera was made the Main_Camera: "Main camera: cam-2." and, when planMainChange converted other
 * cameras, its sentences after it. planMainChange gives '' when nothing was converted, which left the Status line blank.
 */
export function mainCameraMessage(id: string, planMessage: string): string {
  return planMessage === '' ? `Main camera: ${id}.` : `Main camera: ${id}. ${planMessage}`;
}

/** A click (or Enter) on a tile makes that camera the Main_Camera. */
export function selectMain(id: string): string {
  return id;
}

export interface MainChange<T extends { id: string; shotType: ShotType }> {
  /** A new list of new objects; the input is never changed. */
  cameras: T[];
  /** Ids of the cameras changed to orbit, in list order. */
  converted: string[];
  /** '' when nothing was converted. */
  message: string;
}

/**
 * Plan a change of Main_Camera. Only the Main_Camera can be a rail shot (push-in or crane),
 * so every other camera with one of those shot types becomes an orbit shot. All other
 * fields are kept. A camera that stops being the main camera stays an orbit camera. Pure: the input is
 * not mutated.
 *
 * Message: one "<id> changed from <type> to orbit." sentence per converted camera, then
 * "Only the main camera can be a rail shot.", separated by single spaces. '' when nothing was converted.
 */
export function planMainChange<T extends { id: string; shotType: ShotType }>(cameras: readonly T[], newMainId: string): MainChange<T> {
  if (!cameras.some((c) => c.id === newMainId)) {
    throw new Error(`Camera "${newMainId}" is not in the camera list.`);
  }
  const converted: string[] = [];
  const sentences: string[] = [];
  const next = cameras.map((c): T => {
    if (c.id !== newMainId && (c.shotType === 'push-in' || c.shotType === 'crane')) {
      converted.push(c.id);
      sentences.push(`${c.id} changed from ${c.shotType} to orbit.`);
      return { ...c, shotType: 'orbit' };
    }
    return { ...c };
  });
  const message = converted.length === 0 ? '' : `${sentences.join(' ')} Only the main camera can be a rail shot.`;
  return { cameras: next, converted, message };
}
