// Subject view (task 30.1, the Spark car since task 36.4.9c): the car and the road, drawn with Three.js. Loads Three.js but
// needs no WebGL, so the wheel tests can run it in Node. The car's data and its tests are in car-profile.ts,
// car-shading.ts, car-mesh.ts and wheel-roll.ts.
//
// The car is the Spark hatchback, drawn from simple shapes made in code (no brand, logo or plate text, no model file or
// image). car-mesh.ts builds one list of triangles with a colour for each vertex: the shading is baked into those colours,
// so the scene has no light and the material is a MeshBasicMaterial with vertexColors. The car is one mesh for the body and
// one for each of the four wheels (built around their own axles, so they can roll), all built once. Their parts sit inside
// an inner group that is lowered by SUBJECT_CENTRE_HEIGHT, so the outer group's origin is the centre of the car's box and
// the baked pose can be copied onto the outer group as it is.
//
// The wheels turn with the distance the car has travelled (wheel-roll.ts): the distance up to each displayed frame is summed
// from the rig's baked poses once per bake, and showFrame assigns rotation.x = distance / tyre radius.
//
// The road is a flat ribbon plus a centre line. Both are built from ROAD_DRAW_SAMPLES samples along the
// curve, once at setup and again only when the Road points change.
//
// Per-frame path (showFrame): no objects, arrays or closures are created. The OutBuffer is made once.

import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import type { Object3D } from 'three';
import { createArcLengthTable, createCurve } from '../logic/pathkit.js';
import type { OutBuffer, Vec3 } from '../logic/pathkit.js';
import { ROAD_DRAW_SAMPLES, SUBJECT_CENTRE_HEIGHT } from '../logic/constants.js';
import type { CameraRig } from './camera-rig.js';
import { WHEELS } from './car-profile.js';
import { WHEEL_PLACEMENTS, buildSparkCarData, buildSparkWheelData } from './car-mesh.js';
import type { CarMeshData } from './car-mesh.js';
import { ROAD_CENTRE_LINE_HEX, ROAD_HEX } from './palette.js';
import { cumulativeDistances, wheelAngleRad } from './wheel-roll.js';
import type { Position3 } from './wheel-roll.js';

// View-only values (not in the design's Named constants table).
const ROAD_WIDTH_M = 6;
/** The road mesh sits this far above the ground grid, so the two do not flicker (z-fighting). */
const ROAD_LIFT_M = 0.02;
/** The centre line sits this far above the road mesh, for the same reason. */
const ROAD_LINE_LIFT_M = 0.02;
// The road colours are the stage tokens of palette.ts (task 36.4.8); the car's colours are in car-profile.ts.

export interface SubjectViewOptions {
  /**
   * Whether to build the car model. Default true. false builds no car mesh (the Stage_Overview, which puts a flat marker
   * on the car group instead): the group still exists and still follows the baked pose.
   */
  readonly carModel?: boolean;
}

export interface SubjectView {
  /** Add this to the stage scene. It holds the car and the road. */
  readonly object: Object3D;
  /** The car group: its origin is the centre of the car's box and showFrame poses it. Empty when carModel is false. */
  readonly car: Group;
  /**
   * The four wheel meshes (children of the car), in the order of WHEEL_PLACEMENTS. showFrame sets their rotation.x to the
   * angle the wheels have turned at that frame. Empty when carModel is false.
   */
  readonly wheels: readonly Mesh[];
  /**
   * Draw the road through `points` (a closed loop). Does nothing when the points are the same as the
   * last call. Throws (and keeps the old road) when the points cannot make a curve.
   */
  setRoad(points: readonly Vec3[]): void;
  /**
   * Place the car at a displayed frame through the rig and turn its wheels to the angle for that frame (distance travelled up
   * to that frame / tyre radius). Does not ask for a render. After a re-bake the first call builds the distance table again
   * (once per bake); every other call only assigns numbers.
   */
  showFrame(rig: CameraRig, displayedFrame: number): void;
  /** Release the geometries and materials. */
  dispose(): void;
}

// The numbers are the same for every view (main view, tiles, strip), so they are built once and the arrays are shared.
let sparkCarData: CarMeshData | null = null;
let sparkWheelData: { readonly right: CarMeshData; readonly left: CarMeshData } | null = null;

function geometryOf(data: CarMeshData): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
  geometry.setAttribute('color', new BufferAttribute(data.colours, 3));
  return geometry;
}

/**
 * The Spark car in a group lowered by SUBJECT_CENTRE_HEIGHT (so y = 0 is the ground under the car): one mesh for the body
 * and one mesh for each of the four wheels. Every geometry is non-indexed, with a position and a colour for each vertex
 * (car-mesh.ts), and all five meshes share one material that reads the vertex colours and has no lighting of its own. A
 * wheel is built around its own axle and placed at its place on the car, so turning `rotation.x` rolls it; the right and the
 * left side each have one geometry, shared by the front and the rear wheel. Front is +Z, up is +Y. Built once. The four
 * wheel meshes are added to `wheels`.
 */
function buildSparkCar(geometries: BufferGeometry[], materials: MeshBasicMaterial[], wheels: Mesh[]): Group {
  const parts = new Group();
  parts.position.y = -SUBJECT_CENTRE_HEIGHT;

  if (sparkCarData === null) sparkCarData = buildSparkCarData();
  if (sparkWheelData === null) sparkWheelData = { right: buildSparkWheelData(1), left: buildSparkWheelData(-1) };
  const material = new MeshBasicMaterial({ vertexColors: true });
  materials.push(material);

  const body = geometryOf(sparkCarData);
  geometries.push(body);
  parts.add(new Mesh(body, material));

  const right = geometryOf(sparkWheelData.right);
  const left = geometryOf(sparkWheelData.left);
  geometries.push(right, left);
  for (const place of WHEEL_PLACEMENTS) {
    const wheel = new Mesh(place.side > 0 ? right : left, material);
    wheel.position.set(place.x, place.y, place.z);
    parts.add(wheel);
    wheels.push(wheel);
  }
  return parts;
}

interface RoadGeometry {
  ribbon: BufferGeometry;
  line: BufferGeometry;
}

/**
 * Samples the closed curve at ROAD_DRAW_SAMPLES equal arc-length steps and builds the ribbon and the
 * centre line. The ground level is the curve height minus SUBJECT_CENTRE_HEIGHT, plus the small lifts.
 */
function buildRoadGeometry(points: readonly Vec3[]): RoadGeometry {
  const copy = points.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  const table = createArcLengthTable(createCurve(copy, true));
  const n = ROAD_DRAW_SAMPLES;
  const centre = new Float32Array(n * 3);
  const ribbon = new Float32Array(n * 2 * 3);
  const p: Vec3 = { x: 0, y: 0, z: 0 };
  const t: Vec3 = { x: 0, y: 0, z: 0 };
  const half = ROAD_WIDTH_M / 2;

  for (let i = 0; i < n; i++) {
    const d = (table.length * i) / n;
    table.pointAtDistance(d, p);
    table.tangentAtDistance(d, t);
    // Sideways direction on the ground: the tangent turned 90 degrees about Y, made unit length.
    let sx = -t.z;
    let sz = t.x;
    const sideLength = Math.sqrt(sx * sx + sz * sz);
    if (sideLength > 0) {
      sx /= sideLength;
      sz /= sideLength;
    } else {
      sx = 1;
      sz = 0;
    }
    const ground = p.y - SUBJECT_CENTRE_HEIGHT + ROAD_LIFT_M;
    ribbon.set([p.x + sx * half, ground, p.z + sz * half, p.x - sx * half, ground, p.z - sz * half], i * 6);
    centre.set([p.x, ground + ROAD_LINE_LIFT_M, p.z], i * 3);
  }

  // Two triangles per step; the last step wraps to sample 0.
  const indices = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const a = 2 * i;
    const b = 2 * i + 1;
    const c = 2 * ((i + 1) % n);
    const d = 2 * ((i + 1) % n) + 1;
    indices.set([a, b, c, b, d, c], i * 6);
  }

  const ribbonGeometry = new BufferGeometry();
  ribbonGeometry.setAttribute('position', new BufferAttribute(ribbon, 3));
  ribbonGeometry.setIndex(new BufferAttribute(indices, 1));
  const lineGeometry = new BufferGeometry();
  lineGeometry.setAttribute('position', new BufferAttribute(centre, 3));
  return { ribbon: ribbonGeometry, line: lineGeometry };
}

/**
 * Builds the car and the road for `roadPoints`. Throws when the points cannot make a curve.
 * `options.carModel` false builds no car mesh (see SubjectViewOptions).
 */
export function createSubjectView(roadPoints: readonly Vec3[], options: SubjectViewOptions = {}): SubjectView {
  const root = new Group();

  const carGeometries: BufferGeometry[] = [];
  const carMaterials: MeshBasicMaterial[] = [];
  const car = new Group(); // origin = centre of the car's box; the baked pose goes here
  const wheels: Mesh[] = []; // the four wheel meshes; empty when carModel is false
  if (options.carModel !== false) car.add(buildSparkCar(carGeometries, carMaterials, wheels));
  root.add(car);

  const ribbonMaterial = new MeshBasicMaterial({ color: ROAD_HEX, side: DoubleSide });
  const lineMaterial = new LineBasicMaterial({ color: ROAD_CENTRE_LINE_HEX });
  const road = buildRoadGeometry(roadPoints);
  const ribbonMesh = new Mesh(road.ribbon, ribbonMaterial);
  const centreLine = new LineLoop(road.line, lineMaterial);
  root.add(ribbonMesh);
  root.add(centreLine);

  let roadKey = JSON.stringify(roadPoints);
  const out: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

  // The distance the car has travelled up to each displayed frame, from the rig's baked poses. It is built again only when
  // the rig has re-baked (a new bake count, or another rig), never per frame: a re-bake can change the road, the shot length
  // or the speed. The angle of the wheels at a frame is read from it, so scrubbing to any frame gives that frame's angle.
  let distances: Float64Array = new Float64Array(0); // typed Float64Array: cumulativeDistances returns the general type
  let distancesRig: CameraRig | null = null;
  let distancesBake = -1;
  const scratch: OutBuffer = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const rebuildDistances = (rig: CameraRig): void => {
    const positions: Position3[] = [];
    const frames = rig.shotLengthFrames;
    for (let frame = 0; frame < frames; frame++) {
      rig.evaluateSubject(frame, scratch);
      positions.push({ x: scratch.position.x, y: scratch.position.y, z: scratch.position.z });
    }
    distances = cumulativeDistances(positions);
    distancesRig = rig;
    distancesBake = rig.bakeCount;
  };

  return {
    object: root,
    car,
    wheels,
    setRoad(points: readonly Vec3[]): void {
      const key = JSON.stringify(points);
      if (key === roadKey) return;
      const next = buildRoadGeometry(points); // throws before anything is swapped
      ribbonMesh.geometry.dispose();
      centreLine.geometry.dispose();
      ribbonMesh.geometry = next.ribbon;
      centreLine.geometry = next.line;
      roadKey = key;
    },
    showFrame(rig: CameraRig, displayedFrame: number): void {
      if (wheels.length > 0 && (rig !== distancesRig || rig.bakeCount !== distancesBake)) rebuildDistances(rig);
      rig.evaluateSubject(displayedFrame, out);
      car.position.set(out.position.x, out.position.y, out.position.z);
      car.quaternion.set(out.rotation.x, out.rotation.y, out.rotation.z, out.rotation.w);
      if (wheels.length > 0) {
        // Rolling toward +z turns a wheel about +x by a positive angle. Only numbers are assigned here.
        const angle = wheelAngleRad(distances[displayedFrame] as number, WHEELS.radius);
        for (let i = 0; i < wheels.length; i++) (wheels[i] as Mesh).rotation.x = angle;
      }
    },
    dispose(): void {
      for (const g of carGeometries) g.dispose();
      for (const m of carMaterials) m.dispose();
      ribbonMesh.geometry.dispose();
      centreLine.geometry.dispose();
      ribbonMaterial.dispose();
      lineMaterial.dispose();
    },
  };
}
