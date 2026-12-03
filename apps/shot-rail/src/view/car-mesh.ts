// The Spark car's mesh data (task 36.4.9c, design R10, restyle-brief.md section 7; Requirements 3.1, 3.19, 3.20).
// It turns the shape data of car-profile.ts and the shading of car-shading.ts into one list of triangles with one colour
// per vertex, as plain Float32Arrays. It needs no WebGL and no page, so a test can build the car and measure it. Three.js is
// used for one thing only: ExtrudeGeometry, which pushes the two side outlines across the width of the car and bevels the
// edge. Everything else (boxes, cylinders, plates, the colours) is built here from numbers.
//
// The car's frame: x across, y up, z along, the front is +Z, y = 0 is the ground. The extruded outlines are in the plane of
// (z, y) and run along the shape's depth, which is turned a quarter about the y axis: (sx, sy, sz) becomes
// (depth / 2 - sz, sy, sx). That is a proper rotation (no mirror), so no triangle changes its winding and every face keeps
// pointing outward.
//
// There is no scene light. Each triangle's colour is worked out once, here, with shadeFace (a flat part, a light, gets its
// own colour with no shading). The faces are not smoothed: every triangle has its own normal and its own colour, so the three
// vertices of a triangle carry the same colour. Colours are linear RGB, as Three.js vertex colours are.
//
// buildSparkCarData() allocates a lot and runs once, when the car is made (never per frame). It writes no colour of its own:
// every colour is named in CAR_COLOURS (car-profile.ts), which takes them from palette.ts.

import { ExtrudeGeometry, Shape } from 'three';
import {
  BODY_WIDTH_M,
  CABIN_OUTLINE,
  CABIN_WIDTH_M,
  CAR_COLOURS,
  DOOR_BARS,
  EDGE_ROUND_SIDE_M,
  EDGE_ROUND_X_M,
  MIRRORS,
  PLATES,
  REAR_TRIM,
  ROOF_NORMAL_MIN_Y,
  SPOILER_LIP,
  UNDER_BODY,
  WHEELS,
  bodyHalfWidthScale,
  bodyOutlineWithArches,
  cabinWidthScale,
  plateAxes,
  plateCentre,
  PLATE_THICKNESS_M,
} from './car-profile.js';
import type { PlateSpec } from './car-profile.js';
import { faceColour, srgbToLinear } from './car-shading.js';
import type { Rgb } from './car-shading.js';

// ---- the numbers this file chooses ----------------------------------------------------------------------------------

/** The wheel arches are cut with this many segments each. */
export const ARCH_SEGMENTS = 16;
/** The rounded edge of the extruded outlines is made of this many bevel steps. */
export const BEVEL_SEGMENTS = 2;
/** A tyre and its rim disc are 24-sided, a hub is 12-sided. */
export const WHEEL_SEGMENTS = 24;
export const HUB_SEGMENTS = 12;

// The rim disc is a thin disc just inside the outer face of the tyre; the spokes and the hub stand on it, so the outer face
// of the rim is at x 0.88 (car-profile.ts: WHEELS.centreX + width / 2 + rimProud).
const RIM_DISC_THICKNESS_M = 0.01;
const SPOKE_HALF_WIDTH_M = 0.012;
const SPOKE_THICKNESS_M = 0.005;
const DOOR_BAR_THICKNESS_M = 0.006;
/** A triangle with a normal shorter than this has no area (a collapsed bevel): it is left out. */
const DEGENERATE_NORMAL_LENGTH = 1e-12;

// ---- small vector maths ---------------------------------------------------------------------------------------------

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

/** `v` turned by `angle` radians about the vertical (y) axis: +x goes toward -z. */
export function rotateY(v: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}

// ---- triangles -----------------------------------------------------------------------------------------------------

/** Appends the triangle a, b, c to `out`, turned if needed so that its normal points toward `outward`. */
function pushTriangle(out: number[], a: Vec3, b: Vec3, c: Vec3, outward: Vec3): void {
  const normal = cross(sub(b, a), sub(c, a));
  if (dot(normal, outward) < 0) out.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
  else out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
}

/**
 * A box as twelve triangles (108 numbers), every triangle facing outward. `centre` is the middle, `ax`, `ay` and `az` are
 * three unit axes at right angles (in any handedness) and `hx`, `hy` and `hz` are the half sizes along them.
 */
export function orientedBoxTriangles(
  centre: Vec3,
  ax: Vec3,
  ay: Vec3,
  az: Vec3,
  hx: number,
  hy: number,
  hz: number,
): number[] {
  const axes = [ax, ay, az];
  const halves = [hx, hy, hz];
  const corner = (bits: readonly number[]): Vec3 => {
    let x = centre.x;
    let y = centre.y;
    let z = centre.z;
    for (let i = 0; i < 3; i++) {
      const signed = (bits[i] === 1 ? 1 : -1) * (halves[i] as number);
      const axis = axes[i] as Vec3;
      x += signed * axis.x;
      y += signed * axis.y;
      z += signed * axis.z;
    }
    return { x, y, z };
  };
  const cycle: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const out: number[] = [];
  for (let axis = 0; axis < 3; axis++) {
    for (let side = 0; side < 2; side++) {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const quad = cycle.map(([bu, bv]) => {
        const bits = [0, 0, 0];
        bits[axis] = side;
        bits[u] = bu;
        bits[v] = bv;
        return corner(bits);
      });
      const [q0, q1, q2, q3] = quad as [Vec3, Vec3, Vec3, Vec3];
      for (const tri of [[q0, q1, q2], [q0, q2, q3]] as const) {
        const middle: Vec3 = {
          x: (tri[0].x + tri[1].x + tri[2].x) / 3,
          y: (tri[0].y + tri[1].y + tri[2].y) / 3,
          z: (tri[0].z + tri[1].z + tri[2].z) / 3,
        };
        pushTriangle(out, tri[0], tri[1], tri[2], sub(middle, centre));
      }
    }
  }
  return out;
}

/** An axis-aligned box as twelve triangles (108 numbers), facing outward. */
export function boxTriangles(minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number): number[] {
  return orientedBoxTriangles(
    { x: (minX + maxX) / 2, y: (minY + maxY) / 2, z: (minZ + maxZ) / 2 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: 1 },
    (maxX - minX) / 2,
    (maxY - minY) / 2,
    (maxZ - minZ) / 2,
  );
}

/**
 * A cylinder whose axis is parallel to x, from `x0` to `x1` (x0 below x1), centred at (y `cy`, z `cz`), with `segments`
 * corners on the circle (the corners are ON the circle). 4 x `segments` triangles (two for each side quad, one for each cap
 * segment), all facing outward. Throws an Error naming `segments` when it is below 3.
 */
export function cylinderAlongXTriangles(x0: number, x1: number, cy: number, cz: number, radius: number, segments: number): number[] {
  if (!Number.isInteger(segments) || segments < 3) {
    throw new Error(`cylinderAlongXTriangles: segments must be a whole number of 3 or more, got ${String(segments)}`);
  }
  const ring = (x: number, k: number): Vec3 => {
    const angle = (2 * Math.PI * (k % segments)) / segments;
    return { x, y: cy + radius * Math.sin(angle), z: cz + radius * Math.cos(angle) };
  };
  const out: number[] = [];
  const radial = (a: Vec3, b: Vec3, c: Vec3): Vec3 => ({
    x: 0,
    y: (a.y + b.y + c.y) / 3 - cy,
    z: (a.z + b.z + c.z) / 3 - cz,
  });
  const centreLow: Vec3 = { x: x0, y: cy, z: cz };
  const centreHigh: Vec3 = { x: x1, y: cy, z: cz };
  for (let k = 0; k < segments; k++) {
    const a0 = ring(x0, k);
    const b0 = ring(x0, k + 1);
    const a1 = ring(x1, k);
    const b1 = ring(x1, k + 1);
    pushTriangle(out, a0, b0, a1, radial(a0, b0, a1));
    pushTriangle(out, b0, b1, a1, radial(b0, b1, a1));
    pushTriangle(out, centreLow, b0, a0, { x: -1, y: 0, z: 0 });
    pushTriangle(out, centreHigh, a1, b1, { x: 1, y: 0, z: 0 });
  }
  return out;
}

/**
 * The signed volume of `count` triangles from `firstTriangle` (positive when they close a solid with outward faces). The
 * sum is taken from the first vertex of the first triangle, not from the origin: the result is the same for a closed
 * solid, and small parts far from the origin (a hub) keep their precision in Float32 positions.
 */
export function signedVolume(positions: ArrayLike<number>, firstTriangle: number, count: number): number {
  if (count <= 0) return 0;
  const o: Vec3 = {
    x: positions[firstTriangle * 9] as number,
    y: positions[firstTriangle * 9 + 1] as number,
    z: positions[firstTriangle * 9 + 2] as number,
  };
  let sum = 0;
  for (let t = firstTriangle; t < firstTriangle + count; t++) {
    const i = t * 9;
    const a: Vec3 = { x: (positions[i] as number) - o.x, y: (positions[i + 1] as number) - o.y, z: (positions[i + 2] as number) - o.z };
    const b: Vec3 = { x: (positions[i + 3] as number) - o.x, y: (positions[i + 4] as number) - o.y, z: (positions[i + 5] as number) - o.z };
    const c: Vec3 = { x: (positions[i + 6] as number) - o.x, y: (positions[i + 7] as number) - o.y, z: (positions[i + 8] as number) - o.z };
    sum += dot(a, cross(b, c)) / 6;
  }
  return sum;
}

/** The total area of `count` triangles from `firstTriangle`. */
export function surfaceArea(positions: ArrayLike<number>, firstTriangle: number, count: number): number {
  let sum = 0;
  for (let t = firstTriangle; t < firstTriangle + count; t++) {
    const i = t * 9;
    const a: Vec3 = { x: positions[i] as number, y: positions[i + 1] as number, z: positions[i + 2] as number };
    const b: Vec3 = { x: positions[i + 3] as number, y: positions[i + 4] as number, z: positions[i + 5] as number };
    const c: Vec3 = { x: positions[i + 6] as number, y: positions[i + 7] as number, z: positions[i + 8] as number };
    const n = cross(sub(b, a), sub(c, a));
    sum += Math.hypot(n.x, n.y, n.z) / 2;
  }
  return sum;
}

// ---- the extruded outlines ------------------------------------------------------------------------------------------

/**
 * A side outline pushed across `depth` (the width of the part) with the rounded edge, as triangles in the car's frame.
 * `scaleX(z, y)` narrows the part toward its ends (x is multiplied by it). The bevel adds EDGE_ROUND_X_M to each side along
 * the width and EDGE_ROUND_SIDE_M around the outline.
 */
function extrudedOutlineTriangles(
  outline: ReadonlyArray<{ readonly z: number; readonly y: number }>,
  depth: number,
  scaleX: (z: number, y: number) => number,
): number[] {
  const shape = new Shape();
  outline.forEach((p, i) => {
    if (i === 0) shape.moveTo(p.z, p.y);
    else shape.lineTo(p.z, p.y);
  });
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: EDGE_ROUND_X_M,
    bevelSize: EDGE_ROUND_SIDE_M,
    bevelOffset: 0,
    bevelSegments: BEVEL_SEGMENTS,
  });
  const position = geometry.getAttribute('position');
  const out: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const sx = position.getX(i);
    const sy = position.getY(i);
    const sz = position.getZ(i);
    // (sx, sy, sz) -> (depth / 2 - sz, sy, sx): the shape's depth lies across the car, its x runs along the car.
    out.push((depth / 2 - sz) * scaleX(sx, sy), sy, sx);
  }
  geometry.dispose();
  return out;
}

// ---- the result ----------------------------------------------------------------------------------------------------

/** A run of triangles that belong together (one named part of the car). */
export interface CarPart {
  readonly name: string;
  readonly firstTriangle: number;
  readonly triangleCount: number;
}

export interface CarMeshData {
  /** Three numbers (x, y, z) for each of the three vertices of each triangle. Non-indexed. */
  readonly positions: Float32Array;
  /** Three numbers (linear r, g, b) for each vertex; the three vertices of a triangle have the same colour. */
  readonly colours: Float32Array;
  readonly parts: readonly CarPart[];
  readonly triangleCount: number;
}

interface Paint {
  /** A "#rrggbb" colour of CAR_COLOURS. */
  readonly colour: string;
  /** True for a light: its colour is used as it is, with no shading. */
  readonly flat: boolean;
}

const LIGHT_NAMES: ReadonlySet<string> = new Set(['headlight', 'fog-light', 'tail-light']);

interface Builder {
  /**
   * Adds a named run of triangles. Each triangle is shaded from its own normal and its centre height IN THE CAR'S FRAME
   * (so a wheel is shaded where it really stands), then its positions are moved by `-shift` (a wheel is stored around its
   * own axle).
   */
  addPart(name: string, triangles: readonly number[], paint: (normal: Vec3, centreY: number) => Paint, shift?: Vec3): void;
  finish(): CarMeshData;
}

const NO_SHIFT: Vec3 = { x: 0, y: 0, z: 0 };

function createBuilder(): Builder {
  const positions: number[] = [];
  const colours: number[] = [];
  const parts: CarPart[] = [];
  const linear = new Map<string, Rgb>();
  const linearOf = (hex: string): Rgb => {
    let found = linear.get(hex);
    if (found === undefined) {
      found = srgbToLinear(hex);
      linear.set(hex, found);
    }
    return found;
  };

  return {
    addPart(name, triangles, paint, shift = NO_SHIFT): void {
      const first = positions.length / 9;
      for (let i = 0; i < triangles.length; i += 9) {
        const a: Vec3 = { x: triangles[i] as number, y: triangles[i + 1] as number, z: triangles[i + 2] as number };
        const b: Vec3 = { x: triangles[i + 3] as number, y: triangles[i + 4] as number, z: triangles[i + 5] as number };
        const c: Vec3 = { x: triangles[i + 6] as number, y: triangles[i + 7] as number, z: triangles[i + 8] as number };
        const n = cross(sub(b, a), sub(c, a));
        const length = Math.hypot(n.x, n.y, n.z);
        if (length < DEGENERATE_NORMAL_LENGTH) continue;
        const normal: Vec3 = { x: n.x / length, y: n.y / length, z: n.z / length };
        const centreY = (a.y + b.y + c.y) / 3;
        const style = paint(normal, centreY);
        const rgb = faceColour(linearOf(style.colour), normal, centreY, style.flat);
        positions.push(
          a.x - shift.x, a.y - shift.y, a.z - shift.z,
          b.x - shift.x, b.y - shift.y, b.z - shift.z,
          c.x - shift.x, c.y - shift.y, c.z - shift.z,
        );
        for (let v = 0; v < 3; v++) colours.push(rgb.r, rgb.g, rgb.b);
      }
      parts.push({ name, firstTriangle: first, triangleCount: positions.length / 9 - first });
    },
    finish(): CarMeshData {
      return {
        positions: Float32Array.from(positions),
        colours: Float32Array.from(colours),
        parts,
        triangleCount: positions.length / 9,
      };
    },
  };
}

/**
 * Builds the car body as one mesh: the body and the cabin (extruded outlines), the under-body block, the door bars, the
 * mirrors, the spoiler lip, the rear trim, and the lights, the grille and the hood line (plates on the body surface). The
 * four wheels are NOT in it: they turn, so each is built around its own axle (buildSparkWheelData). Runs once; never per
 * frame. The same call always gives the same numbers.
 */
export function buildSparkCarData(): CarMeshData {
  const builder = createBuilder();
  const addPart = builder.addPart;

  const shaded = (colour: string): Paint => ({ colour, flat: false });

  // The body and the cabin.
  addPart(
    'body',
    extrudedOutlineTriangles(bodyOutlineWithArches(ARCH_SEGMENTS), BODY_WIDTH_M, (z) => bodyHalfWidthScale(z)),
    () => shaded(CAR_COLOURS.body),
  );
  addPart(
    'cabin',
    extrudedOutlineTriangles(CABIN_OUTLINE, CABIN_WIDTH_M, (_z, y) => cabinWidthScale(y)),
    (normal) => shaded(normal.y > ROOF_NORMAL_MIN_Y ? CAR_COLOURS.roof : CAR_COLOURS.window),
  );

  // The dark block under the body.
  addPart(
    'under-body',
    boxTriangles(-UNDER_BODY.width / 2, UNDER_BODY.width / 2, UNDER_BODY.yMin, UNDER_BODY.yMax, UNDER_BODY.zMin, UNDER_BODY.zMax),
    () => shaded(CAR_COLOURS.trim),
  );

  // Door bars: thin dark bars on both sides, their outer face at x 0.897.
  const bars: number[] = [];
  for (const z of DOOR_BARS.zs) {
    for (const side of [-1, 1]) {
      const outer = side * DOOR_BARS.outerX;
      const inner = side * (DOOR_BARS.outerX - DOOR_BAR_THICKNESS_M);
      bars.push(
        ...boxTriangles(Math.min(inner, outer), Math.max(inner, outer), DOOR_BARS.yMin, DOOR_BARS.yMax, z - DOOR_BARS.depth / 2, z + DOOR_BARS.depth / 2),
      );
    }
  }
  addPart('door-bars', bars, () => shaded(CAR_COLOURS.trim));

  const mirrors: number[] = [];
  for (const m of MIRRORS) {
    mirrors.push(
      ...boxTriangles(m.x - m.sizeX / 2, m.x + m.sizeX / 2, m.y - m.sizeY / 2, m.y + m.sizeY / 2, m.z - m.sizeZ / 2, m.z + m.sizeZ / 2),
    );
  }
  addPart('mirrors', mirrors, () => shaded(CAR_COLOURS.trim));

  addPart(
    'spoiler',
    boxTriangles(
      -SPOILER_LIP.width / 2,
      SPOILER_LIP.width / 2,
      SPOILER_LIP.centreY - SPOILER_LIP.height / 2,
      SPOILER_LIP.centreY + SPOILER_LIP.height / 2,
      SPOILER_LIP.centreZ - SPOILER_LIP.depth / 2,
      SPOILER_LIP.centreZ + SPOILER_LIP.depth / 2,
    ),
    () => shaded(CAR_COLOURS.body),
  );
  addPart(
    'rear-trim',
    boxTriangles(-REAR_TRIM.width / 2, REAR_TRIM.width / 2, REAR_TRIM.yMin, REAR_TRIM.yMax, REAR_TRIM.zMin, REAR_TRIM.zMax),
    () => shaded(CAR_COLOURS.trim),
  );

  // Plates on the body surface: each is a thin box along its segment of the outline, 12 mm below the real (bevelled) surface
  // and 3 mm proud of it. A plate with `mirrored` is made on both sides of the car, +x side first; its outer end is turned
  // back in the plane of the surface by `turnBackRad` (plateAxes), so the whole plate stays on the surface.
  const plateTriangles = (plate: PlateSpec): number[] => {
    const centre = plateCentre(plate);
    const out: number[] = [];
    const sides: ReadonlyArray<1 | -1> = plate.mirrored ? [1, -1] : [1];
    for (const side of sides) {
      const axes = plateAxes(plate, side);
      out.push(
        ...orientedBoxTriangles(
          { x: side * plate.centreX, y: centre.y, z: centre.z },
          axes.across,
          axes.along,
          axes.normal,
          plate.width / 2,
          plate.height / 2,
          PLATE_THICKNESS_M / 2,
        ),
      );
    }
    return out;
  };
  const platePart = (partName: string, plateName: string): void => {
    const triangles: number[] = [];
    let colour: string = CAR_COLOURS.trim; // typed string: CAR_COLOURS.trim is a literal type, and a plate colour is any string
    for (const plate of PLATES) {
      if (plate.name !== plateName) continue;
      triangles.push(...plateTriangles(plate));
      colour = plate.colour;
    }
    addPart(partName, triangles, () => ({ colour, flat: LIGHT_NAMES.has(plateName) }));
  };
  platePart('headlights', 'headlight');
  platePart('fog-lights', 'fog-light');
  platePart('tail-lights', 'tail-light');
  platePart('grille', 'grille');
  platePart('hood-line', 'hood-line');

  return builder.finish();
}

// ---- the wheels ----------------------------------------------------------------------------------------------------

/** Where one wheel stands in the car's frame (y = 0 is the ground): the axle centre, and which side of the car it is on. */
export interface WheelPlacement {
  /** +1 is the +x (right) side, -1 the -x (left) side. The outer face of the wheel is on this side. */
  readonly side: 1 | -1;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * The four wheels, front and rear on each side: x +-0.76, y 0.34, z +-1.3 (WHEELS in car-profile.ts). The positions are the
 * same as when the wheels were part of the car mesh. Order: right front, right rear, left front, left rear.
 */
export const WHEEL_PLACEMENTS: readonly WheelPlacement[] = [
  { side: 1, x: WHEELS.centreX, y: WHEELS.centreY, z: WHEELS.centreZ },
  { side: 1, x: WHEELS.centreX, y: WHEELS.centreY, z: -WHEELS.centreZ },
  { side: -1, x: -WHEELS.centreX, y: WHEELS.centreY, z: WHEELS.centreZ },
  { side: -1, x: -WHEELS.centreX, y: WHEELS.centreY, z: -WHEELS.centreZ },
];

/**
 * One wheel (tyre, rim disc, hub and five spokes) built around its own axle: the axle centre is (0, 0, 0) and the axle runs
 * along x, so turning the wheel about its local x axis rolls it. `side` is the side of the car: +1 has its outer face (rim,
 * hub and spokes) on +x, -1 on -x, and the two differ only by that mirror, so two geometries serve all four wheels (the
 * front and rear wheel of a side are the same shape). The colours are baked as for the rest of the car, with the height taken
 * where the wheel really stands (axle at y 0.34), and turn with the wheel. Spokes: one points along +z at angle 0, the others
 * follow every 72 degrees. Runs once; the same call always gives the same numbers.
 */
export function buildSparkWheelData(side: 1 | -1): CarMeshData {
  const builder = createBuilder();
  const shaded = (colour: string): Paint => ({ colour, flat: false });
  // The wheel is first made where it stands (axle at x side * 0.76, y 0.34, z 0), so its shading uses the real height, and
  // the builder then moves it onto its axle.
  const axle: Vec3 = { x: side * WHEELS.centreX, y: WHEELS.centreY, z: 0 };
  const tyreOuterX = WHEELS.centreX + WHEELS.width / 2;
  const rimOuterX = tyreOuterX + WHEELS.rimProud - SPOKE_THICKNESS_M; // the disc's outer face; the spokes add the rest
  const faceOuterX = tyreOuterX + WHEELS.rimProud; // the outer face of the whole rim: 0.88
  const span = (a: number, b: number): [number, number] => (side > 0 ? [a, b] : [-b, -a]);

  const [t0, t1] = span(WHEELS.centreX - WHEELS.width / 2, tyreOuterX);
  builder.addPart(
    'tyre',
    cylinderAlongXTriangles(t0, t1, WHEELS.centreY, 0, WHEELS.radius, WHEEL_SEGMENTS),
    (normal) => shaded(Math.abs(normal.x) > 0.5 ? CAR_COLOURS.sideWall : CAR_COLOURS.tyre),
    axle,
  );
  const [r0, r1] = span(rimOuterX - RIM_DISC_THICKNESS_M, rimOuterX);
  builder.addPart(
    'rim',
    cylinderAlongXTriangles(r0, r1, WHEELS.centreY, 0, WHEELS.rimRadius, WHEEL_SEGMENTS),
    () => shaded(CAR_COLOURS.rimDisc),
    axle,
  );
  const [h0, h1] = span(rimOuterX, faceOuterX);
  builder.addPart(
    'hub',
    cylinderAlongXTriangles(h0, h1, WHEELS.centreY, 0, WHEELS.hubRadius, HUB_SEGMENTS),
    () => shaded(CAR_COLOURS.spoke),
    axle,
  );

  const spokes: number[] = [];
  const spokeLength = WHEELS.rimRadius - WHEELS.hubRadius;
  const middleRadius = WHEELS.hubRadius + spokeLength / 2;
  for (let k = 0; k < WHEELS.spokes; k++) {
    const angle = (2 * Math.PI * k) / WHEELS.spokes;
    const along: Vec3 = { x: 0, y: Math.sin(angle), z: Math.cos(angle) }; // from the hub toward the rim
    const across: Vec3 = { x: 0, y: Math.cos(angle), z: -Math.sin(angle) };
    spokes.push(
      ...orientedBoxTriangles(
        {
          x: side * (rimOuterX + SPOKE_THICKNESS_M / 2),
          y: WHEELS.centreY + along.y * middleRadius,
          z: along.z * middleRadius,
        },
        { x: 1, y: 0, z: 0 },
        along,
        across,
        SPOKE_THICKNESS_M / 2,
        spokeLength / 2,
        SPOKE_HALF_WIDTH_M,
      ),
    );
  }
  builder.addPart('spokes', spokes, () => shaded(CAR_COLOURS.spoke), axle);

  return builder.finish();
}
