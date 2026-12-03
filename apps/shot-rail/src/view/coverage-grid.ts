// Coverage_Grid view (task 32.3, restyled in task 36.4.7a: design R7): the Camera views. Six places in two columns:
// one tile per camera, each showing what that camera sees, then the "Add camera" tile, then dashed empty slots
// (tileSlots, coverage-grid-rules.ts). Click or Enter on a tile makes that camera the Main_Camera (through the
// onSelect callback); the Add tile calls onAdd. Loads Three.js, so no test imports this file. The pure rules (when to
// redraw, the camera limit, which camera a click selects, the places and the tile texts) are in coverage-grid-rules.ts,
// the picture size in cover-size-rules.ts.
//
// A tile shows its camera id only (a caption strip along the bottom). The angle and framing words are in the tile's
// accessible name and its tooltip, which the Hint line copies, and are rewritten only when a label changes.
//
// The look (the grid, the 72 px tiles, radius, borders, the Main badge, the caption strip, the dashed tiles) is in the
// page CSS (.cg-*), in the palette tokens; no colour is written here for the tiles. The 3D colours are the stage
// tokens of palette.ts (task 36.4.8).
//
// It draws with the shared auxiliary renderer (aux-renderer.ts). Straight after each tile's render the
// image is copied into that tile's own 2D canvas with drawImage, before the next tile renders. The canvas size is the
// 16:9 render that covers the tile (coverRenderSize), found again when the grid changes size (ResizeObserver).
//
// Each tile is a real <button>, so the browser turns Enter and Space into a click and Tab reaches it. The Add tile is a
// button too. The empty slots are not focusable and are hidden from assistive technology.
// No separate key handler is added (it would fire twice).
//
// setLayout (after a re-bake) builds the tiles and may allocate. render (the per-frame path) creates no
// objects, arrays, strings or closures: the OutBuffers, scratch arrays, size vector and camera are made
// once, label text is only assigned when it changes.

import { Color, GridHelper, PerspectiveCamera, Scene, Vector2 } from 'three';
import type { Material, WebGLRenderer } from 'three';
import type { OutBuffer, Vec3 } from '../logic/pathkit.js';
import { ASPECT_RATIO, FILM_GAUGE, TILE_SIZE_PX } from '../logic/constants.js';
import { fieldOfViewForFocalLengthMm } from '../logic/lens.js';
import type { AngleLabel, FramingLabel } from '../logic/labels.js';
import type { CameraRig, RigSettings } from './camera-rig.js';
import { coverRenderSize } from './cover-size-rules.js';
import { selectMain, shouldRenderGrid, tileAriaLabel, tileSlots, tileTitle } from './coverage-grid-rules.js';
import type { GridMode } from './coverage-grid-rules.js';
import { createLineIcon } from './icons.js';
import { GRID_CENTRE_LINE_HEX, GRID_LINE_HEX, STAGE_BACKGROUND_HEX } from './palette.js';
import { createShotMeasures, measureShot } from './shot-measures.js';
import { createSubjectView } from './subject-view.js';

// View-only values (not in the design's Named constants table). The 3D colours are the stage tokens of palette.ts.
const NEAR_PLANE_M = 0.1;
const FAR_PLANE_M = 1000;
const GRID_SIZE_M = 200;
const GRID_DIVISIONS = 100; // 2 m cells, the same ground grid as the main view
const MAIN_TAG_TEXT = 'Main';
const ADD_TEXT = 'Add camera';
const ADD_TOOLTIP = "Add a camera. It copies the main camera's placement and lens.";
const ADD_ICON_SIZE_PX = 14;
const RAD_TO_DEG = 180 / Math.PI;
const NO_LABEL = ''; // before the first draw

export interface CoverageGrid {
  /** Rebuild the tiles from `settings`. Call after every re-bake that succeeded. Does not draw: call render next. */
  setLayout(settings: RigSettings): void;
  /** Mark one tile as the Main_Camera (border, "Main" badge, aria-pressed, name). No render. */
  setMain(cameraId: string): void;
  /**
   * Change one tile's lens and vertical field of view. No DOM is rebuilt and nothing is drawn: call render next.
   * An unknown id, or a lens that is not a finite number above 0, does nothing. Throws nothing.
   */
  setLensMm(cameraId: string, lensMm: number): void;
  /**
   * Draw every tile at `displayedFrame` when shouldRenderGrid says so. Returns true when it drew.
   * Never draws outside Angle mode. `msSinceLast` is the time since the last draw, in ms.
   */
  render(
    rig: CameraRig,
    displayedFrame: number,
    mode: GridMode,
    changed: boolean,
    playing: boolean,
    msSinceLast: number,
  ): boolean;
  /**
   * Show or hide the whole grid (the tiles stay in the DOM, so focus and the main marker are kept).
   * Does not draw: after showing, call render with changed = true, because tiles built while hidden are blank.
   */
  setVisible(visible: boolean): void;
  /** Release this view's geometries and materials and remove the tiles. The shared renderer is not touched. */
  dispose(): void;
}

interface Tile {
  readonly id: string;
  readonly button: HTMLButtonElement;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly badge: HTMLElement;
  lensMm: number; // changed in place by setLensMm
  verticalFovRad: number; // changed in place by setLensMm
  isMain: boolean;
  lastAngle: AngleLabel | typeof NO_LABEL;
  lastFraming: FramingLabel | typeof NO_LABEL;
}

/** Shows a plain message in `container`, replacing its content. Text only, never markup. */
function showMessage(container: HTMLElement, text: string): void {
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.style.margin = '0';
  p.style.padding = '8px';
  p.textContent = text;
  container.replaceChildren(p);
}

function disposeMaterial(material: Material | Material[]): void {
  if (Array.isArray(material)) {
    for (const m of material) m.dispose();
  } else {
    material.dispose();
  }
}

/**
 * Builds the Coverage_Grid inside `container`. `auxRenderer` is the shared auxiliary renderer.
 * `onSelect` is called with the camera id when a tile is clicked or activated with Enter (or Space).
 * `onAdd` is called when the Add tile is pressed; the caller adds the camera or says why it cannot.
 * The grid does not change the Main_Camera itself: the caller decides, then calls setMain.
 */
export function createCoverageGrid(
  container: HTMLElement,
  auxRenderer: WebGLRenderer,
  roadPoints: readonly Vec3[],
  onSelect: (cameraId: string) => void,
  onAdd: () => void,
): CoverageGrid {
  const scene = new Scene();
  const ground = new GridHelper(GRID_SIZE_M, GRID_DIVISIONS, GRID_CENTRE_LINE_HEX, GRID_LINE_HEX);
  scene.add(ground);
  const subjectView = createSubjectView(roadPoints);
  scene.add(subjectView.object);
  scene.background = new Color(STAGE_BACKGROUND_HEX); // the shared renderer's clear colour is not relied on

  // One camera for every tile; position, rotation and lens are set per tile.
  const camera = new PerspectiveCamera(50, ASPECT_RATIO, NEAR_PLANE_M, FAR_PLANE_M);
  camera.aspect = ASPECT_RATIO;
  camera.filmGauge = FILM_GAUGE;
  let cameraLensMm = 0; // 0 means "not set yet"

  const camOut: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const subjectOut: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const measures = createShotMeasures(); // shared calculation with the Readout (shot-measures.ts)
  const sizeScratch = new Vector2();

  let tiles: Tile[] = [];
  let tileWidthPx: number = TILE_SIZE_PX.width; // the size before the first layout
  let tileHeightPx: number = TILE_SIZE_PX.height;
  let sizeStale = true; // true until the tile box has been measured (it cannot be while the grid is hidden)
  let lastRig: CameraRig | null = null; // the last draw, so a change of size can draw again (no object per draw)
  let lastFrame = 0;
  let disposed = false;

  // One listener on the container (created once). A tile is a <button>, so Enter and Space arrive as clicks.
  container.addEventListener('click', (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const add = target.closest('button[data-add]');
    if (add !== null && container.contains(add)) {
      onAdd();
      return;
    }
    const button = target.closest('button[data-camera-id]');
    if (button === null || !container.contains(button)) return;
    const id = button.getAttribute('data-camera-id');
    if (id === null) return;
    onSelect(selectMain(id));
  });

  // Writes the accessible name and the tooltip of a tile. Called only when a label or the main camera changes.
  const refreshText = (tile: Tile): void => {
    if (tile.lastAngle === NO_LABEL || tile.lastFraming === NO_LABEL) return; // before the first draw: the id only
    tile.button.setAttribute('aria-label', tileAriaLabel(tile.id, tile.lastAngle, tile.lastFraming, tile.isMain));
    tile.button.title = tileTitle(tile.id, tile.lastAngle, tile.lastFraming);
  };

  // Finds the render size for the tile box (the 16:9 size that covers it) and gives it to every canvas. Returns true
  // when the size changed. Not per frame: after the tiles are built, when the grid is shown, and on a resize.
  const applySize = (): boolean => {
    const first = tiles[0];
    if (first === undefined) return false;
    const boxWidth = first.button.clientWidth;
    const boxHeight = first.button.clientHeight;
    if (boxWidth <= 0 || boxHeight <= 0) return false; // hidden: measure again when shown
    sizeStale = false;
    const size = coverRenderSize(boxWidth, boxHeight, window.devicePixelRatio || 1);
    if (size.width === tileWidthPx && size.height === tileHeightPx && first.canvas.width === size.width) return false;
    tileWidthPx = size.width;
    tileHeightPx = size.height;
    for (const tile of tiles) {
      tile.canvas.width = size.width; // setting the size clears the canvas: the caller draws again
      tile.canvas.height = size.height;
    }
    return true;
  };

  const drawTile = (rig: CameraRig, tile: Tile, displayedFrame: number): void => {
    rig.evaluate(tile.id, displayedFrame, camOut);
    camera.position.set(camOut.position.x, camOut.position.y, camOut.position.z);
    camera.quaternion.set(camOut.rotation.x, camOut.rotation.y, camOut.rotation.z, camOut.rotation.w);
    if (cameraLensMm !== tile.lensMm) {
      camera.setFocalLength(tile.lensMm);
      cameraLensMm = tile.lensMm;
    }

    auxRenderer.getSize(sizeScratch);
    if (sizeScratch.x !== tileWidthPx || sizeScratch.y !== tileHeightPx) {
      auxRenderer.setSize(tileWidthPx, tileHeightPx, false);
    }
    auxRenderer.render(scene, camera);
    tile.ctx.drawImage(auxRenderer.domElement, 0, 0, tileWidthPx, tileHeightPx);

    // Angle_Label (elevation from the true subject centre) and Framing_Label (how much of the frame the
    // car's box covers): one shared calculation, the same one the Readout uses.
    measureShot(camOut, subjectOut, tile.verticalFovRad, measures);
    const angle = measures.angle;
    const framing = measures.framing;
    if (angle !== tile.lastAngle || framing !== tile.lastFraming) {
      tile.lastAngle = angle;
      tile.lastFraming = framing;
      refreshText(tile); // the name and the tooltip change only when a label does
    }
  };

  const drawAll = (rig: CameraRig, displayedFrame: number): void => {
    subjectView.showFrame(rig, displayedFrame);
    rig.evaluateSubject(displayedFrame, subjectOut);
    for (let i = 0; i < tiles.length; i++) drawTile(rig, tiles[i], displayedFrame);
  };

  // Returns null when the browser cannot make a 2D canvas.
  const makeTile = (id: string, lensMm: number): Tile | null => {
    const canvas = document.createElement('canvas');
    canvas.className = 'cg-canvas';
    canvas.width = tileWidthPx;
    canvas.height = tileHeightPx;
    const ctx = canvas.getContext('2d');
    if (ctx === null) return null;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cg-tile';
    button.setAttribute('data-camera-id', id);
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', id); // the words come with the first draw (refreshText)
    button.title = id;

    // The caption strip: the camera id only (Requirement 7.4). The words are in the name and the tooltip.
    const caption = document.createElement('span');
    caption.className = 'cg-caption';
    caption.textContent = id;
    const badge = document.createElement('span');
    badge.className = 'cg-badge';
    badge.textContent = MAIN_TAG_TEXT;
    badge.hidden = true;
    button.append(canvas, caption, badge);

    return {
      id,
      button,
      canvas,
      ctx,
      badge,
      lensMm,
      verticalFovRad: fieldOfViewForFocalLengthMm(lensMm).verticalDeg / RAD_TO_DEG,
      isMain: false,
      lastAngle: NO_LABEL,
      lastFraming: NO_LABEL,
    };
  };

  // The "Add camera" tile: a button like the Add chip in the left rail.
  const makeAddTile = (): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cg-add';
    button.setAttribute('data-add', 'true');
    button.setAttribute('aria-label', ADD_TEXT);
    button.title = ADD_TOOLTIP;
    const text = document.createElement('span');
    text.textContent = ADD_TEXT;
    button.append(createLineIcon('plus', { size: ADD_ICON_SIZE_PX }), text);
    return button;
  };

  const makeEmptySlot = (): HTMLElement => {
    const slot = document.createElement('div');
    slot.className = 'cg-empty';
    slot.setAttribute('aria-hidden', 'true');
    return slot;
  };

  const markMain = (cameraId: string): void => {
    for (const t of tiles) {
      const isMain = t.id === cameraId;
      t.isMain = isMain;
      t.button.setAttribute('aria-pressed', isMain ? 'true' : 'false');
      t.button.classList.toggle('is-main', isMain);
      t.badge.hidden = !isMain;
      refreshText(t);
    }
  };

  // The tile box changes size with the window or when the grid is shown. Draw the tiles again at the new size.
  const observer = new ResizeObserver(() => {
    if (disposed || tiles.length === 0) return;
    if (applySize() && lastRig !== null) drawAll(lastRig, lastFrame);
  });
  observer.observe(container);

  return {
    setLayout(settings: RigSettings): void {
      subjectView.setRoad(settings.road.points); // throws before anything below changes

      const next: Tile[] = [];
      const items: HTMLElement[] = [];
      for (const c of settings.cameras) {
        const tile = makeTile(c.id, c.lensMm);
        if (tile === null) {
          showMessage(container, 'The grid could not start: this browser could not create a 2D canvas.');
          tiles = [];
          return;
        }
        next.push(tile);
        items.push(tile.button);
      }
      const slots = tileSlots(next.length);
      if (slots.add) items.push(makeAddTile());
      for (let i = 0; i < slots.empty; i++) items.push(makeEmptySlot());
      container.replaceChildren(...items);
      tiles = next;
      sizeStale = true;
      applySize();
      markMain(settings.mainCameraId);
    },
    setMain(cameraId: string): void {
      markMain(cameraId);
    },
    setLensMm(cameraId: string, lensMm: number): void {
      if (!Number.isFinite(lensMm) || lensMm <= 0) return;
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        if (tile.id !== cameraId) continue;
        tile.lensMm = lensMm; // drawTile applies it to the shared camera when it differs
        tile.verticalFovRad = fieldOfViewForFocalLengthMm(lensMm).verticalDeg / RAD_TO_DEG;
        return;
      }
    },
    render(
      rig: CameraRig,
      displayedFrame: number,
      mode: GridMode,
      changed: boolean,
      playing: boolean,
      msSinceLast: number,
    ): boolean {
      if (disposed || tiles.length === 0) return false;
      if (!shouldRenderGrid(mode, changed, playing, msSinceLast)) return false;
      if (sizeStale) applySize(); // only until the tile box could be measured
      lastRig = rig;
      lastFrame = displayedFrame;
      drawAll(rig, displayedFrame);
      return true;
    },
    setVisible(visible: boolean): void {
      // The CSS (#grid) makes it a grid; an empty inline display gives that back, "none" hides it.
      container.style.display = visible ? '' : 'none';
      if (visible) sizeStale = true;
    },
    dispose(): void {
      disposed = true;
      observer.disconnect();
      tiles = [];
      lastRig = null;
      container.replaceChildren();
      subjectView.dispose();
      ground.geometry.dispose();
      disposeMaterial(ground.material);
    },
  };
}
