// Controls (task 37.1, restyled in tasks 36.4.3b and 36.4.3c): the mode control, the camera chips, the placement
// fields, the lens presets and slider, and in Move mode the Shot_Type squares and the Shot_Length field. Every control
// has a tooltip (a Term_Text line where one exists) and its key where there is room for it (Requirement 18.2):
// key chips on the mode buttons and in the section headers, the key in the tooltip and the Hint line for the
// placement sliders and the Frames number field, which have no room. It only DISPLAYS the keys; the keyboard is
// wired in keyboard.ts. Every drag-style control has a key alternative: the sliders (placement and lens) and the
// selects work with the arrow keys natively, and the Frames field takes typed values.
//
// It touches the DOM, so no test imports this file. The pure rules (checking typed values, building new
// settings, key and tooltip texts) are in controls-rules.ts.
//
// Controls never bake and never start playback. They build NEW settings from the caller's current settings
// (getSettings), hand them to onChange, and the caller does the re-bake. The lens does not re-bake: it goes
// through onLens. Settings edits apply to the Main_Camera; select another camera to edit that one.

import {
  LENS_PRESETS_MM,
  LENS_ZOOM_MAX_MM,
  LENS_ZOOM_MIN_MM,
  MAX_CAMERAS,
  SHOT_LENGTH_MAX,
  SHOT_LENGTH_MIN,
} from '../logic/constants.js';
import { presetOf } from '../logic/lens-zoom.js';
import type { ShotType } from '../logic/shot-builders.js';
import { LENS_TERMS, MEASURE_TERMS, SHOT_TYPE_TERMS } from '../logic/term-text.js';
import type { RigSettings } from './camera-rig.js';
import type { GridMode } from './coverage-grid-rules.js';
import {
  FIELD_KEY_HINT,
  PLACEMENT_SLIDERS,
  SLIDER_KEY_HINT,
  cameraChipLabel,
  cameraChipTitle,
  checkShotLengthText,
  keyChipText,
  keyHint,
  lensCustomText,
  placementSpokenText,
  placementValueText,
  shotLengthHelpForTyped,
  shotLengthHelpText,
  snapPlacementValue,
  withAddedCamera,
  withKeyHint,
  withPlacementValue,
  withRemovedCamera,
  withShotLength,
  withShotType,
} from './controls-rules.js';
import type { PlacementField } from './controls-rules.js';
import { createLineIcon } from './icons.js';
import { setRegionEmpty } from './layout.js';
import { isPanelVisible } from './mode-panels-rules.js';
import type { PanelId } from './mode-panels-rules.js';

// View-only values (not in the design's Named constants table).
const CONTROLS_EMPTY_ID = 'controls-empty';
const LENS_SLIDER_ID = 'lens-slider';
const LENS_PRESETS_ID = 'lens-presets';
const SHOT_TYPE_ID = 'shot-type';
const SHOT_LENGTH_ID = 'shot-length';
const FIELD_ID_PREFIX = 'camera-';
const LENS_SLIDER_STEP_MM = 1;
const SHOT_LENGTH_STEP_FRAMES = 1;
const ATTR_SELECT = 'data-select';
const ATTR_REMOVE = 'data-remove';
const MODE_ANGLE_TEXT = 'Angle';
const MODE_MOVE_TEXT = 'Move';
const MODE_LABEL = 'Mode';
const MODE_ANGLE_TOOLTIP = 'Angle mode: place the cameras and compare their views.';
const MODE_MOVE_TOOLTIP = 'Move mode: choose the shot type and length of the main camera.';
const CAMERAS_LABEL = 'Cameras';
const PLACEMENT_LABEL_PREFIX = 'Placement of';
const LENS_LABEL = 'Lens';
const LENS_PRESET_KEY_NOTE = '(L cycles through the presets.)';
const LENS_PRESETS_LABEL = 'Lens presets';
const ADD_CAMERA_TEXT = 'Add';
const ADD_CAMERA_LABEL = 'Add camera';
const ADD_CAMERA_TOOLTIP = "Add a camera. It copies the main camera's placement and lens.";
const REMOVE_TEXT = 'Remove';
const LENS_SLIDER_LABEL = 'Lens zoom';
const SHOT_TYPE_LABEL = 'Shot type';
const SHOT_LENGTH_LABEL = 'Shot length';
const SHOT_LENGTH_UNIT = 'frames';
const SHOT_LENGTH_FIELD_LABEL = 'Frames';
const SHOT_TYPE_KEY_NOTE = '(S cycles through the shot types.)';
const LENGTH_TOOLTIP = 'The length of the shot in whole frames, from 60 to 600, at 30 frames per second.';
const MAIN_LINE_PREFIX = 'Main camera:';
const MAIN_LINE_CLASS = 'main-line';
const CHIP_ICON_SIZE_PX = 12;
const ADD_ICON_SIZE_PX = 14;

const SHOT_TYPES: readonly { readonly type: ShotType; readonly text: string }[] = [
  { type: 'push-in', text: 'Push-in' },
  { type: 'orbit', text: 'Orbit' },
  { type: 'tracking', text: 'Tracking' },
  { type: 'crane', text: 'Crane' },
];

export interface ControlsOptions {
  /** Where the mode control, camera chips and the placement fields go (above the lens). */
  topBox: HTMLElement;
  /** Where Shot_Type and Shot_Length go (below the lens). */
  afterLensBox: HTMLElement;
  /** The empty lens field. The Lens header, the four preset squares and the slider are added to it. */
  lensField: HTMLElement;
  mode: GridMode;
  /** The caller's current settings. Edits start from these, never from the rig's own copy. */
  getSettings: () => RigSettings;
  /**
   * Apply new settings: pause, re-bake, redraw. Returns false when the settings could not be applied
   * (the caller keeps the old ones and says why in the status line).
   */
  onChange: (next: RigSettings, message: string) => boolean;
  /** A camera was chosen in the list: make it the Main_Camera (same path as a tile click). */
  onSelectCamera: (id: string) => void;
  /** A lens preset square or the slider was used. The caller applies the lens without a re-bake. */
  onLens: (mm: number) => void;
  onMode: (mode: GridMode) => void;
  /** A value was refused. The caller shows the message in the status line. */
  onRefuse: (message: string) => void;
}

export interface Controls {
  /** Show these settings in every control. Call after every change of settings or of the Main_Camera. */
  show(settings: RigSettings): void;
  /** Show the lens in the preset squares, the "Custom" text and the slider. The caller applies the lens itself. */
  setLens(mm: number): void;
  /** Show the mode in the tabs. Does not call onMode. */
  setMode(mode: GridMode): void;
}

/** A small key chip: the key as it is written on the keyboard ("A", "L", "1 to 6"). */
function makeKeyChip(text: string): HTMLElement {
  const chip = document.createElement('span');
  chip.className = 'key-chip';
  chip.textContent = text;
  return chip;
}

function makeNumberInput(id: string, min: number | null, max: number | null, step: number, title: string | null): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'number';
  input.id = id;
  input.step = String(step);
  if (min !== null) input.min = String(min);
  if (max !== null) input.max = String(max);
  if (title !== null) input.title = title;
  return input;
}

interface SectionHeader {
  readonly element: HTMLElement;
  /** The title text (and anything appended to it, such as the Custom lens text). */
  readonly title: HTMLElement;
}

/** A section header: the title on the left, key chips at the right end (so no row grows). */
function makeHeader(text: string, chips: readonly string[]): SectionHeader {
  const element = document.createElement('div');
  element.className = 'section-header';
  const title = document.createElement('span');
  title.className = 'section-title';
  title.textContent = text;
  element.appendChild(title);
  const chipBox = document.createElement('span');
  chipBox.className = 'section-chips';
  for (const chip of chips) chipBox.appendChild(makeKeyChip(chip));
  element.appendChild(chipBox);
  return { element, title };
}

/** The elements of one camera chip, kept so show() can update them in place. */
interface ChipParts {
  id: string;
  wrapper: HTMLElement;
  select: HTMLButtonElement;
  remove: HTMLButtonElement;
}

/** Builds the controls inside the boxes. Call once. Hides the "controls are not built yet" message. */
export function createControls(options: ControlsOptions): Controls {
  const { topBox, afterLensBox, lensField, getSettings, onChange } = options;

  // --- mode control ----------------------------------------------------------------------------
  const modeGroup = document.createElement('div');
  modeGroup.className = 'segmented mode-control';
  modeGroup.setAttribute('role', 'group');
  modeGroup.setAttribute('aria-label', MODE_LABEL);
  const makeModeButton = (text: string, action: 'mode-angle' | 'mode-move', tooltip: string): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'segment';
    button.title = withKeyHint(tooltip, keyHint(action));
    const label = document.createElement('span');
    label.textContent = text;
    button.append(label, makeKeyChip(keyChipText(action)));
    return button;
  };
  const angleTab = makeModeButton(MODE_ANGLE_TEXT, 'mode-angle', MODE_ANGLE_TOOLTIP);
  const moveTab = makeModeButton(MODE_MOVE_TEXT, 'mode-move', MODE_MOVE_TOOLTIP);
  modeGroup.append(angleTab, moveTab);

  // The tabs only. The public setMode (below, once every panel exists) also shows and hides the panels.
  const setTabs = (mode: GridMode): void => {
    angleTab.setAttribute('aria-pressed', mode === 'angle' ? 'true' : 'false');
    moveTab.setAttribute('aria-pressed', mode === 'move' ? 'true' : 'false');
  };
  angleTab.addEventListener('click', () => {
    setMode('angle');
    options.onMode('angle');
  });
  moveTab.addEventListener('click', () => {
    setMode('move');
    options.onMode('move');
  });

  // --- camera chips ----------------------------------------------------------------------------
  const cameraGroup = document.createElement('div');
  cameraGroup.className = 'rail-group';
  cameraGroup.setAttribute('role', 'group');
  cameraGroup.setAttribute('aria-label', CAMERAS_LABEL);
  const cameraHeader = makeHeader(CAMERAS_LABEL, [`${keyChipText('select-slot-1')} to ${keyChipText('select-slot-6')}`]);
  const cameraGrid = document.createElement('div');
  cameraGrid.className = 'cam-grid';
  cameraGroup.append(cameraHeader.element, cameraGrid);

  // The Add chip is made once and put in the first free slot of the grid.
  const addChip = document.createElement('button');
  addChip.type = 'button';
  addChip.className = 'cam-add';
  addChip.setAttribute('aria-label', ADD_CAMERA_LABEL);
  addChip.title = ADD_CAMERA_TOOLTIP;
  addChip.append(createLineIcon('plus', { size: ADD_ICON_SIZE_PX }), document.createTextNode(ADD_CAMERA_TEXT));

  // One listener for the whole grid (created once); chips are updated in place by show().
  cameraGrid.addEventListener('click', (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const select = target.closest(`button[${ATTR_SELECT}]`);
    if (select !== null) {
      const id = select.getAttribute(ATTR_SELECT);
      if (id !== null) options.onSelectCamera(id);
      return;
    }
    const remove = target.closest(`button[${ATTR_REMOVE}]`);
    if (remove === null) return;
    const id = remove.getAttribute(ATTR_REMOVE);
    if (id === null) return;
    const result = withRemovedCamera(getSettings(), id);
    if (!result.ok) {
      options.onRefuse(result.message);
      return;
    }
    onChange(result.settings, result.message);
  });

  addChip.addEventListener('click', () => {
    const result = withAddedCamera(getSettings());
    if (!result.ok) {
      options.onRefuse(result.message); // CAMERA_LIMIT_MESSAGE at the sixth camera
      return;
    }
    onChange(result.settings, result.message);
  });

  // --- placement fields ------------------------------------------------------------------------
  const placementBox = document.createElement('div');
  placementBox.className = 'rail-group';
  placementBox.setAttribute('role', 'group');
  const placementHeader = makeHeader(PLACEMENT_LABEL_PREFIX, []);
  placementBox.appendChild(placementHeader.element);
  const placementInputs = new Map<string, HTMLInputElement>();
  const placementValueSpans = new Map<string, HTMLElement>();
  for (const spec of PLACEMENT_SLIDERS) {
    const id = `${FIELD_ID_PREFIX}${spec.field}`;
    // The tooltip, then the key text (Requirement 18.2: no room for a key chip here), copied into the Hint line.
    const tooltip = withKeyHint(termTitleFor(spec.field), SLIDER_KEY_HINT);
    const row = document.createElement('div');
    row.className = 'placement-row';
    const label = document.createElement('label');
    label.htmlFor = id;
    label.className = 'placement-name';
    label.textContent = spec.name;
    label.title = tooltip;
    const input = document.createElement('input');
    input.type = 'range';
    input.id = id;
    input.className = 'placement-slider';
    input.min = String(spec.min);
    input.max = String(spec.max);
    input.step = String(spec.step);
    input.title = tooltip;
    input.setAttribute('aria-label', spec.accessibleName);
    // The value as text beside the slider. Hidden from assistive technology: aria-valuetext already speaks it.
    const valueText = document.createElement('span');
    valueText.className = 'placement-value';
    valueText.setAttribute('aria-hidden', 'true');
    // One handler for the `input` event, so a mouse drag and every arrow key press act at once. A slider cannot hold
    // a wrong value, so there is no refusal message and no aria-invalid.
    input.addEventListener('input', () => {
      const value = snapPlacementValue(spec, Number(input.value));
      valueText.textContent = placementValueText(spec, value);
      input.setAttribute('aria-valuetext', placementSpokenText(spec, value));
      const settings = getSettings();
      const applied = onChange(withPlacementValue(settings, settings.mainCameraId, spec.field, value), '');
      if (!applied) show(getSettings());
    });
    row.append(label, input, valueText);
    placementBox.appendChild(row);
    placementInputs.set(spec.field, input);
    placementValueSpans.set(spec.field, valueText);
  }

  topBox.replaceChildren(modeGroup, cameraGroup, placementBox);

  // --- lens: header, four preset squares, slider -----------------------------------------------
  lensField.replaceChildren();
  const lensHeader = makeHeader(LENS_LABEL, [keyChipText('cycle-lens'), keyChipText('zoom-in', 'zoom-out')]);
  const lensCustom = document.createElement('span');
  lensCustom.className = 'section-custom';
  lensHeader.title.append(' ', lensCustom);

  const presetGroup = document.createElement('div');
  presetGroup.id = LENS_PRESETS_ID;
  presetGroup.className = 'segmented lens-presets';
  presetGroup.setAttribute('role', 'group');
  presetGroup.setAttribute('aria-label', LENS_PRESETS_LABEL);
  presetGroup.title = MEASURE_TERMS.lens.text;
  const presetButtons = new Map<number, HTMLButtonElement>();
  for (const mm of LENS_PRESETS_MM) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'segment';
    button.textContent = String(mm);
    button.setAttribute('aria-label', `${mm} mm lens`);
    const line = LENS_TERMS[mm];
    button.title = withKeyHint(line === undefined ? `${mm} mm lens.` : line.text, LENS_PRESET_KEY_NOTE);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => options.onLens(mm));
    presetButtons.set(mm, button);
    presetGroup.appendChild(button);
  }

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = LENS_SLIDER_ID;
  slider.className = 'lens-slider';
  slider.min = String(LENS_ZOOM_MIN_MM);
  slider.max = String(LENS_ZOOM_MAX_MM);
  slider.step = String(LENS_SLIDER_STEP_MM);
  slider.title = withKeyHint(MEASURE_TERMS.lensZoom.text, keyHint('zoom-in', 'zoom-out'));
  // The visible label is gone (the Lens header says what it is); the accessible name keeps the key.
  slider.setAttribute('aria-label', `${LENS_SLIDER_LABEL} ${keyHint('zoom-in', 'zoom-out')}`);
  slider.addEventListener('input', () => {
    const mm = Number(slider.value);
    if (Number.isFinite(mm)) options.onLens(mm);
  });
  lensField.append(lensHeader.element, presetGroup, slider);

  const setLens = (mm: number): void => {
    slider.value = String(mm); // the browser snaps a value that is not on a step
    slider.setAttribute('aria-valuetext', `${Math.round(mm)} mm`);
    const preset = presetOf(mm);
    for (const [presetMm, button] of presetButtons) {
      button.setAttribute('aria-pressed', presetMm === preset ? 'true' : 'false');
    }
    const custom = lensCustomText(mm);
    if (lensCustom.textContent !== custom) lensCustom.textContent = custom;
  };

  // --- Shot_Type and Shot_Length (Move mode, task 36.4.3c) --------------------------------------
  // The 'Main camera: <id>' line at the top of the Move panel (14 px muted, the id in the text colour, 600).
  // show() updates the id in place. Its text is still "Main camera: cam-1" (Requirement 8.16).
  const mainLine = document.createElement('p');
  mainLine.className = MAIN_LINE_CLASS;
  mainLine.append(`${MAIN_LINE_PREFIX} `);
  const mainLineId = document.createElement('strong');
  mainLineId.className = 'main-line-id';
  mainLine.appendChild(mainLineId);

  // Shot type: a 2 x 2 grid of the same squares as the lens presets. The S key still cycles the type through
  // the same handler as before (main.ts); the squares go through withShotType, as the select did.
  const shotTypeBox = document.createElement('div');
  shotTypeBox.className = 'rail-group';
  const shotTypeHeader = makeHeader(SHOT_TYPE_LABEL, [keyChipText('cycle-shot-type')]);
  const shotTypeGrid = document.createElement('div');
  shotTypeGrid.id = SHOT_TYPE_ID;
  shotTypeGrid.className = 'segmented shot-type-grid';
  shotTypeGrid.setAttribute('role', 'group');
  shotTypeGrid.setAttribute('aria-label', SHOT_TYPE_LABEL);
  const shotTypeButtons = new Map<ShotType, HTMLButtonElement>();
  for (const entry of SHOT_TYPES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'segment';
    button.textContent = entry.text;
    button.title = withKeyHint(SHOT_TYPE_TERMS[entry.type].text, SHOT_TYPE_KEY_NOTE);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const settings = getSettings();
      const changed = withShotType(settings, settings.mainCameraId, entry.type);
      if (!onChange(changed.settings, changed.message)) show(getSettings());
    });
    shotTypeButtons.set(entry.type, button);
    shotTypeGrid.appendChild(button);
  }
  shotTypeBox.append(shotTypeHeader.element, shotTypeGrid);

  // Shot length: the "Frames" field and one muted line under it with the range and the seconds.
  const lengthBox = document.createElement('div');
  lengthBox.className = 'rail-group';
  const lengthHeader = makeHeader(SHOT_LENGTH_LABEL, []);
  const lengthRow = document.createElement('div');
  lengthRow.className = 'placement-row';
  const lengthTooltip = withKeyHint(LENGTH_TOOLTIP, FIELD_KEY_HINT);
  const lengthLabel = document.createElement('label');
  lengthLabel.htmlFor = SHOT_LENGTH_ID;
  lengthLabel.textContent = SHOT_LENGTH_FIELD_LABEL;
  lengthLabel.title = lengthTooltip;
  const lengthInput = makeNumberInput(SHOT_LENGTH_ID, SHOT_LENGTH_MIN, SHOT_LENGTH_MAX, SHOT_LENGTH_STEP_FRAMES, lengthTooltip);
  lengthInput.setAttribute('aria-label', `${SHOT_LENGTH_LABEL} (${SHOT_LENGTH_UNIT})`);
  lengthRow.append(lengthLabel, lengthInput);
  const lengthHelp = document.createElement('p');
  lengthHelp.className = 'shot-length-help';
  lengthBox.append(lengthHeader.element, lengthRow, lengthHelp);

  // The help line follows the field as it is typed; an empty or invalid field keeps the last valid line.
  const showLengthHelp = (text: string | null): void => {
    if (text !== null && lengthHelp.textContent !== text) lengthHelp.textContent = text;
  };
  lengthInput.addEventListener('input', () => showLengthHelp(shotLengthHelpForTyped(lengthInput.value)));
  lengthInput.addEventListener('change', () => {
    const checked = checkShotLengthText(lengthInput.value);
    if (!checked.ok) {
      lengthInput.setAttribute('aria-invalid', 'true');
      options.onRefuse(checked.message); // 59 and 601 stop here, with the range in the message
      return;
    }
    lengthInput.removeAttribute('aria-invalid');
    if (!onChange(withShotLength(getSettings(), checked.value), '')) show(getSettings());
  });

  afterLensBox.replaceChildren(mainLine, shotTypeBox, lengthBox);

  // --- panels by mode (Requirements 7.13, 7.14, 8.16) ------------------------------------------
  // Hidden with the `hidden` property; the DOM is kept and nothing is rebuilt. The Straight_Line_Distance
  // line is in the Readout, not here, so it is not hidden by this code.
  const panels: readonly { readonly id: PanelId; readonly element: HTMLElement }[] = [
    { id: 'cameras', element: cameraGroup },
    { id: 'placement', element: placementBox },
    { id: 'lens', element: lensField },
    { id: 'shot', element: afterLensBox },
  ];

  const setMode = (mode: GridMode): void => {
    setTabs(mode);
    const active = document.activeElement;
    let focusHidden = false;
    for (const panel of panels) {
      const visible = isPanelVisible(panel.id, mode);
      panel.element.hidden = !visible;
      if (!visible && active !== null && panel.element.contains(active)) focusHidden = true;
    }
    // A hidden element cannot keep focus: move it to the button of the mode that is now active.
    if (focusHidden) (mode === 'angle' ? angleTab : moveTab).focus();
  };
  setMode(options.mode);

  // --- show ------------------------------------------------------------------------------------
  // The chips built last time, in order. Every chip keeps a Remove button; the main chip's is hidden.
  let chipParts: ChipParts[] = [];

  function makeChip(id: string): ChipParts {
    const wrapper = document.createElement('div');
    wrapper.className = 'cam-chip';
    const select = document.createElement('button');
    select.type = 'button';
    select.className = 'cam-select';
    select.textContent = id; // the chip shows the id only
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'cam-remove';
    remove.appendChild(createLineIcon('x', { size: CHIP_ICON_SIZE_PX }));
    wrapper.append(select, remove);
    return { id, wrapper, select, remove };
  }

  function fillChip(part: ChipParts, index: number, id: string, shotType: ShotType, isMain: boolean): void {
    part.select.setAttribute(ATTR_SELECT, id);
    part.select.setAttribute('aria-pressed', isMain ? 'true' : 'false');
    part.select.setAttribute('aria-label', cameraChipLabel(id, isMain, shotType));
    part.select.title = cameraChipTitle(id, isMain, index);
    part.wrapper.classList.toggle('is-main', isMain);
    // The remove button has no key; its name and tooltip are "Remove cam-2" (Requirement 18.1).
    part.remove.setAttribute(ATTR_REMOVE, id);
    part.remove.title = `${REMOVE_TEXT} ${id}`;
    part.remove.setAttribute('aria-label', `${REMOVE_TEXT} ${id}`);
    part.remove.hidden = isMain;
  }

  function show(settings: RigSettings): void {
    const active = document.activeElement;
    const focusedId = active instanceof Element ? active.getAttribute(ATTR_SELECT) : null;

    placementHeader.title.textContent = `${PLACEMENT_LABEL_PREFIX} ${settings.mainCameraId}`;
    placementBox.setAttribute('aria-label', `${PLACEMENT_LABEL_PREFIX} ${settings.mainCameraId}`);
    if (mainLineId.textContent !== settings.mainCameraId) mainLineId.textContent = settings.mainCameraId;

    // Same ids in the same order: update the existing chips in place, so a click that follows a field's
    // change event still lands on a live button. Otherwise (camera added, removed or reordered) rebuild.
    let sameIds = chipParts.length === settings.cameras.length;
    for (let i = 0; sameIds && i < chipParts.length; i++) {
      if (chipParts[i].id !== settings.cameras[i].id) sameIds = false;
    }
    if (sameIds) {
      for (let i = 0; i < chipParts.length; i++) {
        const c = settings.cameras[i];
        fillChip(chipParts[i], i, c.id, c.shotType, c.id === settings.mainCameraId);
      }
    } else {
      const parts: ChipParts[] = [];
      const slots: HTMLElement[] = [];
      for (let i = 0; i < settings.cameras.length; i++) {
        const camera = settings.cameras[i];
        const part = makeChip(camera.id);
        fillChip(part, i, camera.id, camera.shotType, camera.id === settings.mainCameraId);
        parts.push(part);
        slots.push(part.wrapper);
      }
      // Six slots in all: the cameras, then the Add chip (while there is room), then dashed empty slots.
      if (settings.cameras.length < MAX_CAMERAS) slots.push(addChip);
      while (slots.length < MAX_CAMERAS) {
        const empty = document.createElement('div');
        empty.className = 'cam-empty';
        empty.setAttribute('aria-hidden', 'true');
        slots.push(empty);
      }
      chipParts = parts;
      cameraGrid.replaceChildren(...slots);
      if (focusedId !== null) {
        const again = cameraGrid.querySelector<HTMLElement>(`button[${ATTR_SELECT}="${focusedId}"]`);
        if (again !== null) again.focus();
      }
    }

    const main = settings.cameras.find((c) => c.id === settings.mainCameraId);
    if (main !== undefined) {
      placementValue('bearingDeg', main.bearingDeg);
      placementValue('heightM', main.heightM);
      placementValue('horizontalDistanceM', main.horizontalDistanceM);
      for (const [type, button] of shotTypeButtons) {
        button.setAttribute('aria-pressed', type === main.shotType ? 'true' : 'false');
      }
      setLens(main.lensMm);
    }
    lengthInput.value = String(settings.shotLengthFrames);
    lengthHelp.textContent = shotLengthHelpText(settings.shotLengthFrames);
    for (const input of placementInputs.values()) input.removeAttribute('aria-invalid');
    lengthInput.removeAttribute('aria-invalid');
  }

  /** Shows one placement value in its slider, its value text and its aria-valuetext. */
  function placementValue(field: string, value: number): void {
    const input = placementInputs.get(field);
    const valueText = placementValueSpans.get(field);
    const spec = PLACEMENT_SLIDERS.find((s) => s.field === field);
    if (input === undefined || valueText === undefined || spec === undefined) return;
    input.value = String(value); // the browser keeps a value inside the range and on a step
    valueText.textContent = placementValueText(spec, value);
    input.setAttribute('aria-valuetext', placementSpokenText(spec, value));
  }

  show(getSettings());
  setRegionEmpty(CONTROLS_EMPTY_ID, false);

  return { show, setLens, setMode };
}

/** The Term_Text line for a placement field (bearing, height, horizontal distance). */
function termTitleFor(field: PlacementField): string {
  switch (field) {
    case 'bearingDeg':
      return MEASURE_TERMS.bearing.text;
    case 'heightM':
      return MEASURE_TERMS.height.text;
    case 'horizontalDistanceM':
      return MEASURE_TERMS.horizontalDistance.text;
  }
}
