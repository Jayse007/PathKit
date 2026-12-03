// Stage_Overview (task 31.1, restyled in task 36.4.7b: design R7): a small top-down view of the car, the road, the
// camera positions and the camera rails (push-in and crane). Loads Three.js, so no test imports this file. The pure
// framing maths is in stage-overview-framing.ts, which a test can import.
//
// The box is not square: it follows its panel (the rest of the right rail). On every size change the canvas is set to
// the box (times the pixel ratio cap) and the framing is worked out again with the box's own aspect, from the ground
// points kept at setLayout. The car is a flat square marker in the text colour on the car group of the subject view
// (createSubjectView with carModel: false builds no car mesh). The main camera is an orange cone with a page-colour
// outline cone behind it; the other cameras are muted cones. The markers use the palette (palette.ts). The background
// and the road keep their old colours until task 36.4.8.
//
// It draws with the shared auxiliary renderer (aux-renderer.ts). Straight after each render the image is
// copied into this view's own 2D canvas with drawImage, so the shared renderer is free for the next view.
//
// setLayout (after a re-bake) and a size change build geometry and may allocate. showFrame (the per-frame path)
// creates no objects, arrays or closures: the OutBuffer, the size scratch vector and the render function are made
// once, and the camera markers are moved in place.

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  Vector2,
} from 'three';
import type { WebGLRenderer } from 'three';
import type { OutBuffer, Vec3 } from '../logic/pathkit.js';
import { DEVICE_PIXEL_RATIO_CAP } from '../logic/constants.js';
import type { CameraRig, RigSettings } from './camera-rig.js';
import {
  CAR_MARKER_HEX,
  MAIN_CAMERA_HEX,
  OTHER_CAMERA_HEX,
  PAGE_BACKGROUND_HEX,
  RAIL_HEX,
} from './palette.js';
import { computeTopDownFraming, extendRailEnd } from './stage-overview-framing.js';
import { createSubjectView } from './subject-view.js';

// View-only values (not in the design's Named constants table).
const FRAMING_MARGIN_FRACTION = 0.1; // free space around everything, each side
const FRAMING_MIN_HALF_HEIGHT_M = 10; // never zoom in closer than a 20 m tall view
const FRAMING_SAMPLE_COUNT = 9; // frames sampled along the shot, to keep an orbiting camera inside the view
const OVERVIEW_CAMERA_HEIGHT_M = 300; // the top-down camera hovers this far above the ground
const OVERVIEW_NEAR_M = 1;
const OVERVIEW_FAR_M = 700;
const MARKER_SIZE_FRACTION = 0.05; // marker length as a fraction of the view height, so it stays readable
const CAR_MARKER_SIZE_FRACTION = 0.05; // the car's flat square, as a fraction of the view height
const OUTLINE_SCALE = 1.3; // the page-colour cone behind the main marker
const MARKER_RADIUS = 0.35; // unit marker: a cone 1 long, pointing along the camera's forward axis
const MARKER_LENGTH = 1;
const MARKER_SEGMENTS = 8;
const CAR_MARKER_RENDER_ORDER = 7;
const RAIL_RENDER_ORDER = 8;
const OUTLINE_RENDER_ORDER = 9;
const MARKER_RENDER_ORDER = 10;
const BACKGROUND_COLOUR = 0x20242a; // moves to the palette in task 36.4.8

export interface StageOverview {
  /** The 2D canvas the overview is copied into. It is already inside the container. */
  readonly canvas: HTMLCanvasElement;
  /**
   * Rebuild the road, the camera markers, the rails and the framing from `settings`. Call after every
   * re-bake that succeeded. The rig must have baked these settings. Throws when the Road cannot make a curve.
   * Does not draw: call showFrame next, because the markers start at the origin.
   */
  setLayout(rig: CameraRig, settings: RigSettings): void;
  /** Move the car and the camera markers to a displayed frame through the rig, render, and copy. */
  showFrame(rig: CameraRig, displayedFrame: number): void;
  /** Release this view's geometries and materials. The shared renderer is not touched. */
  dispose(): void;
}

interface Marker {
  readonly id: string;
  readonly group: Group;
}

interface GroundPoint {
  x: number;
  z: number;
}

/** Shows a plain message in `container`, replacing its content. Text only, never markup. */
function showMessage(container: HTMLElement, text: string): void {
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.style.margin = '0';
  p.style.padding = '8px';
  p.style.color = 'var(--text)';
  p.textContent = text;
  container.replaceChildren(p);
}

/**
 * Builds the Stage_Overview inside `container` (a box the page sizes: it follows its panel and is not square).
 * `auxRenderer` is the shared auxiliary renderer. Returns null after showing a message when the 2D canvas
 * cannot start.
 */
export function createStageOverview(
  container: HTMLElement,
  auxRenderer: WebGLRenderer,
  roadPoints: readonly Vec3[],
): StageOverview | null {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    showMessage(container, 'The overview could not start: this browser could not create a 2D canvas.');
    return null;
  }
  container.replaceChildren(canvas); // the page CSS (#overview canvas) fills the box with it

  const scene = new Scene();
  scene.background = new Color(BACKGROUND_COLOUR);

  const camera = new OrthographicCamera(-1, 1, 1, -1, OVERVIEW_NEAR_M, OVERVIEW_FAR_M);
  camera.up.set(0, 0, -1); // north (-Z) is up the picture, +X is to the right
  camera.position.set(0, OVERVIEW_CAMERA_HEIGHT_M, 0);
  camera.lookAt(0, 0, 0);

  // No car mesh: the car is a flat square marker in the text colour on the car group, lying face up.
  const subjectView = createSubjectView(roadPoints, { carModel: false });
  scene.add(subjectView.object);
  const carMarkerGeometry = new PlaneGeometry(1, 1);
  const carMarkerMaterial = new MeshBasicMaterial({ color: CAR_MARKER_HEX, depthTest: false });
  const carMarker = new Mesh(carMarkerGeometry, carMarkerMaterial);
  carMarker.rotation.x = -Math.PI / 2; // a plane faces +Z; turn it to face up (+Y)
  carMarker.renderOrder = CAR_MARKER_RENDER_ORDER;
  subjectView.car.add(carMarker);

  // Markers and rails sit in one group that setLayout rebuilds.
  const layoutGroup = new Group();
  scene.add(layoutGroup);
  const markerGeometry = new ConeGeometry(MARKER_RADIUS, MARKER_LENGTH, MARKER_SEGMENTS);
  const mainMaterial = new MeshBasicMaterial({ color: MAIN_CAMERA_HEX, depthTest: false });
  const otherMaterial = new MeshBasicMaterial({ color: OTHER_CAMERA_HEX, depthTest: false });
  const outlineMaterial = new MeshBasicMaterial({ color: PAGE_BACKGROUND_HEX, depthTest: false });
  const railMaterial = new LineBasicMaterial({ color: RAIL_HEX, depthTest: false });
  let railGeometries: BufferGeometry[] = [];
  let markers: Marker[] = [];
  let groundPoints: GroundPoint[] = []; // road points, camera positions and rail ends, kept for the next framing

  const out: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const sizeScratch = new Vector2();
  let widthPx = 1;
  let heightPx = 1;
  let laidOut = false;
  let disposed = false;

  // Created once. Copies the shared renderer's image into this view's canvas straight after the render.
  const render = (): void => {
    if (disposed || !laidOut) return;
    auxRenderer.getSize(sizeScratch);
    if (sizeScratch.x !== widthPx || sizeScratch.y !== heightPx) auxRenderer.setSize(widthPx, heightPx, false);
    auxRenderer.render(scene, camera);
    ctx.drawImage(auxRenderer.domElement, 0, 0, widthPx, heightPx);
  };

  // Frames the ground points for the box's own aspect and sizes the markers to the view height. Runs after setLayout
  // and on a size change only, not per frame.
  const applyFraming = (): void => {
    if (!laidOut) return;
    const framing = computeTopDownFraming(
      groundPoints,
      widthPx / heightPx,
      FRAMING_MARGIN_FRACTION,
      FRAMING_MIN_HALF_HEIGHT_M,
    );
    camera.left = -framing.halfWidth;
    camera.right = framing.halfWidth;
    camera.top = framing.halfHeight;
    camera.bottom = -framing.halfHeight;
    camera.position.set(framing.centreX, OVERVIEW_CAMERA_HEIGHT_M, framing.centreZ);
    camera.lookAt(framing.centreX, 0, framing.centreZ);
    camera.updateProjectionMatrix();

    const viewHeight = 2 * framing.halfHeight;
    for (const m of markers) m.group.scale.setScalar(viewHeight * MARKER_SIZE_FRACTION);
    carMarker.scale.setScalar(viewHeight * CAR_MARKER_SIZE_FRACTION);
  };

  // Runs on a size change only, not per frame. Setting the canvas size clears it, so draw again.
  const resize = (): void => {
    const ratio = Math.min(window.devicePixelRatio || 1, DEVICE_PIXEL_RATIO_CAP);
    const width = Math.round(container.clientWidth * ratio);
    const height = Math.round(container.clientHeight * ratio);
    if (width <= 0 || height <= 0 || (width === widthPx && height === heightPx)) return;
    widthPx = width;
    heightPx = height;
    canvas.width = width;
    canvas.height = height;
    applyFraming(); // the aspect changed
    render();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const clearLayout = (): void => {
    layoutGroup.clear();
    for (const g of railGeometries) g.dispose();
    railGeometries = [];
    markers = [];
  };

  return {
    canvas,
    setLayout(rig: CameraRig, settings: RigSettings): void {
      subjectView.setRoad(settings.road.points); // throws before anything below changes
      clearLayout();

      const n = settings.shotLengthFrames;
      const ground: GroundPoint[] = settings.road.points.map((p) => ({ x: p.x, z: p.z }));
      const first: Vec3 = { x: 0, y: 0, z: 0 };
      const last: Vec3 = { x: 0, y: 0, z: 0 };
      const end: Vec3 = { x: 0, y: 0, z: 0 };
      const newMarkers: Marker[] = [];
      const newRails: BufferGeometry[] = [];

      for (const c of settings.cameras) {
        // Positions along the shot, so that an orbiting camera stays inside the picture.
        const samples = Math.min(n, FRAMING_SAMPLE_COUNT);
        for (let i = 0; i < samples; i++) {
          const frame = samples > 1 ? Math.round((i * (n - 1)) / (samples - 1)) : 0;
          rig.evaluate(c.id, frame, out);
          ground.push({ x: out.position.x, z: out.position.z });
        }

        if (c.shotType === 'push-in' || c.shotType === 'crane') {
          rig.evaluate(c.id, 0, out);
          first.x = out.position.x;
          first.y = out.position.y;
          first.z = out.position.z;
          rig.evaluate(c.id, n - 1, out);
          last.x = out.position.x;
          last.y = out.position.y;
          last.z = out.position.z;
          extendRailEnd(first, last, n, end);
          ground.push({ x: end.x, z: end.z });

          const geometry = new BufferGeometry();
          geometry.setAttribute(
            'position',
            new BufferAttribute(new Float32Array([first.x, first.y, first.z, end.x, end.y, end.z]), 3),
          );
          const rail = new Line(geometry, railMaterial);
          rail.renderOrder = RAIL_RENDER_ORDER;
          layoutGroup.add(rail);
          newRails.push(geometry);
        }
      }

      for (const c of settings.cameras) {
        const isMain = c.id === settings.mainCameraId;
        const group = new Group(); // scaled by applyFraming to the view height
        if (isMain) {
          // The outline: a bigger cone in the page colour behind the orange one, so the marker stands out on the road.
          const outline = new Mesh(markerGeometry, outlineMaterial);
          outline.rotation.x = -Math.PI / 2;
          outline.scale.setScalar(OUTLINE_SCALE);
          outline.renderOrder = OUTLINE_RENDER_ORDER;
          group.add(outline);
        }
        const cone = new Mesh(markerGeometry, isMain ? mainMaterial : otherMaterial);
        cone.rotation.x = -Math.PI / 2; // the cone's tip points along -Z, the camera's forward axis
        cone.renderOrder = MARKER_RENDER_ORDER;
        group.add(cone);
        layoutGroup.add(group);
        newMarkers.push({ id: c.id, group });
      }

      railGeometries = newRails;
      markers = newMarkers;
      groundPoints = ground;
      laidOut = true;
      applyFraming();
    },
    showFrame(rig: CameraRig, displayedFrame: number): void {
      subjectView.showFrame(rig, displayedFrame);
      for (let i = 0; i < markers.length; i++) {
        const m = markers[i];
        rig.evaluate(m.id, displayedFrame, out);
        m.group.position.set(out.position.x, out.position.y, out.position.z);
        m.group.quaternion.set(out.rotation.x, out.rotation.y, out.rotation.z, out.rotation.w);
      }
      render();
    },
    dispose(): void {
      disposed = true;
      observer.disconnect();
      clearLayout();
      markerGeometry.dispose();
      carMarkerGeometry.dispose();
      carMarkerMaterial.dispose();
      mainMaterial.dispose();
      otherMaterial.dispose();
      outlineMaterial.dispose();
      railMaterial.dispose();
      subjectView.dispose();
    },
  };
}
