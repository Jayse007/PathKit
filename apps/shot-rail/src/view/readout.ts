// Readout (task 38.1, four rows since task 36.4.6c, design R7): the right-hand column. It shows, for the main
// camera at the displayed frame, exactly four rows, each with a muted label at the left and the value at the right:
//   Angle          the Angle_Label and the elevation, "High angle · 20.6°"
//   Framing        the Framing_Label and the fill, "Medium · 56%"
//   Field of view  the horizontal field of view, "54.4°" (the vertical one is in the row's tooltip)
//   Distance       the Straight_Line_Distance, "8.5 m"
// Everything is read-only text. There is no "More" button: the "commonly said" notes, their sources and the cut-off
// sentence are in the About panel (about-panel-rules.ts).
//
// It touches the DOM, so no test imports this file. The numbers and labels come from shot-measures.ts, the
// same calculation the Coverage_Grid tile captions use, so the two always agree. Formatting and wording
// helpers are in readout-rules.ts (pure). Every explanation and cut-off text is read from ../logic/term-text.ts
// and is not rewritten here.
//
// Findings of the motion check are not shown here: the Timeline marks them and the Motion_Check_Button lists them.
//
// Per frame: show() makes no objects, arrays or closures. Each number is rounded to its shown decimals and
// the text is built and assigned only when that rounded number changed. The field of view is computed only
// when the lens changed. A row's tooltip is written only when its label changed (a rare event, so those few
// strings may be created then).
//
// The values change up to 30 times a second while playing, so none of them is a live region. Each value is
// focusable (Tab) so keyboard users get its explanation in the hint line.

import { fieldOfViewForFocalLengthMm } from '../logic/lens.js';
import type { OutBuffer } from '../logic/pathkit.js';
import { MEASURE_TERMS } from '../logic/term-text.js';
import type { CameraRig } from './camera-rig.js';
import { setRegionEmpty } from './layout.js';
import {
  DISTANCE_DECIMALS,
  ELEVATION_DECIMALS,
  FIELD_OF_VIEW_DECIMALS,
  FILL_DECIMALS,
  READOUT_LABELS,
  angleRowText,
  angleRowTooltip,
  degreesText,
  fieldOfViewRowTooltip,
  framingRowText,
  framingRowTooltip,
  metresText,
  valueKey,
} from './readout-rules.js';
import { createShotMeasures, measureShot } from './shot-measures.js';

// View-only values (not in the design's Named constants table).
const EMPTY_REGION_ID = 'readout-empty';
const RAD_TO_DEG = 180 / Math.PI;
const NO_KEY = Number.NaN; // never equal to a real key, so the first show writes every value
const NO_TEXT = '';

export interface Readout {
  /**
   * Show the main camera `cameraId` with lens `lensMm` at `displayedFrame`. Call it on every change of the
   * displayed frame, the lens, the main camera and after a re-bake. `displayedFrame` must be inside the
   * baked shot (the rig throws otherwise). Never bakes. No allocation while the labels and lens are unchanged.
   */
  show(rig: CameraRig, cameraId: string, lensMm: number, displayedFrame: number): void;
}

interface Row {
  /** The element that carries the hover line (its `title`). */
  readonly row: HTMLElement;
  /** The value text. Its parent is focusable, so the hint line shows the row's line on keyboard focus. */
  readonly value: HTMLElement;
}

/**
 * Builds the Readout inside `container` (the readout column) and hides its empty-region message.
 * Returns null when `container` is null.
 */
export function createReadout(container: HTMLElement | null): Readout | null {
  if (container === null) return null;

  const list = document.createElement('dl');
  list.className = 'ro-list';

  // A row is `dt` (muted label, left) and `dd` (value, right, focusable) inside one div that carries the title.
  // The div is the nearest titled ancestor of the focused value.
  const makeRow = (label: string, title: string): Row => {
    const row = document.createElement('div');
    row.className = 'ro-row';
    row.title = title;
    const term = document.createElement('dt');
    term.className = 'ro-label';
    term.textContent = label;
    const value = document.createElement('dd');
    value.className = 'ro-value';
    value.tabIndex = 0;
    const valueText = document.createElement('span');
    value.append(valueText);
    row.append(term, value);
    list.append(row);
    return { row, value: valueText };
  };

  const angleRow = makeRow(READOUT_LABELS.angle, NO_TEXT);
  const framingRow = makeRow(READOUT_LABELS.framing, NO_TEXT);
  const fieldOfViewRow = makeRow(READOUT_LABELS.fieldOfView, NO_TEXT);
  const distanceRow = makeRow(READOUT_LABELS.distance, MEASURE_TERMS.straightLineDistance.text);

  container.append(list);
  setRegionEmpty(EMPTY_REGION_ID, false);

  // Scratch and last-shown state, made once.
  const camOut: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const subjectOut: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const measures = createShotMeasures();
  let lastLensMm = NO_KEY;
  let verticalFovRad = 0;
  let lastAngle = NO_TEXT;
  let lastFraming = NO_TEXT;
  let lastElevationKey = NO_KEY;
  let lastFillKey = NO_KEY;
  let lastStraightKey = NO_KEY;

  return {
    show(rig: CameraRig, cameraId: string, lensMm: number, displayedFrame: number): void {
      if (lensMm !== lastLensMm) {
        // Lens changes only: the object this makes is not a per-frame cost.
        const fov = fieldOfViewForFocalLengthMm(lensMm); // throws for a bad lens, before anything changes
        verticalFovRad = fov.verticalDeg / RAD_TO_DEG;
        fieldOfViewRow.value.textContent = degreesText(
          valueKey(fov.horizontalDeg, FIELD_OF_VIEW_DECIMALS),
          FIELD_OF_VIEW_DECIMALS,
        );
        fieldOfViewRow.row.title = fieldOfViewRowTooltip(valueKey(fov.verticalDeg, FIELD_OF_VIEW_DECIMALS));
        lastLensMm = lensMm;
      }

      rig.evaluate(cameraId, displayedFrame, camOut);
      rig.evaluateSubject(displayedFrame, subjectOut);
      measureShot(camOut, subjectOut, verticalFovRad, measures);

      // The Angle row: the text changes when the label or the shown elevation changes; the tooltip when the label does.
      const angle = measures.angle;
      const elevationKey = valueKey(measures.elevationDeg, ELEVATION_DECIMALS);
      if (angle !== lastAngle || elevationKey !== lastElevationKey) {
        angleRow.value.textContent = angleRowText(angle, elevationKey);
        if (angle !== lastAngle) angleRow.row.title = angleRowTooltip(angle);
        lastAngle = angle;
        lastElevationKey = elevationKey;
      }

      const framing = measures.framing;
      const fillKey = valueKey(measures.fillPercent, FILL_DECIMALS);
      if (framing !== lastFraming || fillKey !== lastFillKey) {
        framingRow.value.textContent = framingRowText(framing, fillKey);
        if (framing !== lastFraming) framingRow.row.title = framingRowTooltip(framing);
        lastFraming = framing;
        lastFillKey = fillKey;
      }

      const straightKey = valueKey(measures.straightLineDistanceM, DISTANCE_DECIMALS);
      if (straightKey !== lastStraightKey) {
        distanceRow.value.textContent = metresText(straightKey, DISTANCE_DECIMALS);
        lastStraightKey = straightKey;
      }
    },
  };
}
