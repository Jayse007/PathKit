// The Spark car's shape data and the pure rules around it (task 36.4.9a, design R10, restyle-brief.md section 7;
// Requirements 3.1, 3.19, 3.20). Pure: no Three.js, no DOM, no clock, no I/O, so a test may import it. The mesh is
// built from this data in task 36.4.9c and the baked shading is in task 36.4.9b.
//
// Units are metres. y = 0 is the ground, the front of the car is +Z and up is +Y. The side outlines are lists of
// (z, y) points: z goes along the car and y up. The car is a hatchback drawn from shapes (no brand, logo, plate text or
// model file). It must fit the car box: |x| at most 0.9, y from 0 to 1.4 and |z| at most 2.2 (CAR_HALF_EXTENT_* in
// ../logic/constants.ts). carExtents() adds up every part, so a test can check the fit from the data alone.
//
// The colours are not written here: each one is defined once in palette.ts and only named here (CAR_COLOURS).
//
// The rounded edge: the brief says "a 0.035 rounded edge" and also says the prototype measured |x| 0.89, y up to 1.395 and
// z from -2.17 to 2.171. Read together, the 0.035 is the bevel along the width of the shape (x) and the bevel in the side
// view (y and z) is 0.015: with 0.035 everywhere the roof (1.38) would reach 1.415, above the 1.4 limit. The two numbers
// are named below, so a change of reading is a change of one line.

import {
  SPARK_BODY,
  SPARK_FOG_LIGHT,
  SPARK_HEADLIGHT,
  SPARK_RIM_DISC,
  SPARK_ROOF,
  SPARK_SHADOW_TINT,
  SPARK_SIDE_WALL,
  SPARK_SPOKE,
  SPARK_TAIL_LIGHT,
  SPARK_TYRE,
  SPARK_WARM_WHITE,
  SPARK_WINDOW,
} from './palette.js';

/** A point of a side outline: z along the car (front is +), y up. */
export interface Point2 {
  readonly z: number;
  readonly y: number;
}

const point = (z: number, y: number): Point2 => ({ z, y });

// ---- colours (named here, written in palette.ts) ------------------------------------------------------------------

export const CAR_COLOURS = {
  body: SPARK_BODY,
  roof: SPARK_ROOF,
  window: SPARK_WINDOW,
  tyre: SPARK_TYRE,
  sideWall: SPARK_SIDE_WALL,
  rimDisc: SPARK_RIM_DISC,
  spoke: SPARK_SPOKE,
  headlight: SPARK_HEADLIGHT,
  fogLight: SPARK_FOG_LIGHT,
  tailLight: SPARK_TAIL_LIGHT,
  /** Dark trim (the under-body block, door bars, mirrors, rear trim, grille, hood line): the tyre colour, as the brief says. */
  trim: SPARK_TYRE,
  /** The shading's shadow colour is mixed toward this (task 36.4.9b). */
  shadowTint: SPARK_SHADOW_TINT,
  /** The shading's highlight colour is mixed toward this (task 36.4.9b). */
  warmWhite: SPARK_WARM_WHITE,
} as const;

// ---- the body ---------------------------------------------------------------------------------------------------

/** The side outline of the body, closed along y = 0.27. Clockwise when z is drawn to the right and y up. */
export const BODY_OUTLINE: readonly Point2[] = [
  point(-2.12, 0.27),
  point(-2.15, 0.4),
  point(-2.15, 0.74),
  point(-2.08, 0.9),
  point(-1.0, 0.92),
  point(0.9, 0.92),
  point(1.5, 0.88),
  point(1.98, 0.78),
  point(2.14, 0.64),
  point(2.15, 0.42),
  point(2.09, 0.27),
];

/** The width of the body (x), before the rounded edge. */
export const BODY_WIDTH_M = 1.72;
/** The side outline of the cabin. Counter-clockwise when z is drawn to the right and y up. */
export const CABIN_OUTLINE: readonly Point2[] = [
  point(0.95, 0.89),
  point(0.3, 1.38),
  point(-1.6, 1.38),
  point(-2.05, 1.05),
  point(-2.08, 0.89),
];
/** The width of the cabin (x), before the rounded edge. */
export const CABIN_WIDTH_M = 1.6;

/** The rounded edge along the width (x): added to each side of the body and the cabin. */
export const EDGE_ROUND_X_M = 0.035;
/** The rounded edge in the side view (y and z): added around the outlines. See the note at the top of the file. */
export const EDGE_ROUND_SIDE_M = 0.015;

/** The bottom edge of the body, where the wheel arches are cut. */
export const BODY_BOTTOM_Y_M = 0.27;
/** A roof face has a normal whose y is above this (the roof is painted `roof`, the other cabin faces `window`). */
export const ROOF_NORMAL_MIN_Y = 0.7;

// The body narrows toward both ends: x scale = 1 - 0.09 x smoothstep(|z|, 1.3, 2.15).
const BODY_NARROW_FROM_Z = 1.3;
const BODY_NARROW_TO_Z = 2.15;
const BODY_NARROW_AMOUNT = 0.09;
// The cabin narrows upward: x scale = 1 - 0.2 x clamp((y - 0.89) / 0.5).
const CABIN_NARROW_FROM_Y = 0.89;
const CABIN_NARROW_RANGE_Y = 0.5;
const CABIN_NARROW_AMOUNT = 0.2;

// ---- the wheel arches -------------------------------------------------------------------------------------------

export const ARCH_RADIUS_M = 0.42;
export const ARCH_CENTRE_Y_M = 0.34;
/** The arches are centred at z +1.3 and z -1.3. */
export const ARCH_CENTRE_Z_M = 1.3;

// The circle of radius 0.42 centred at y 0.34 meets y 0.27 where sin(a) = (0.27 - 0.34) / 0.42 (about 0.414 either side).
const ARCH_END_ANGLE_RAD = Math.asin((ARCH_CENTRE_Y_M - BODY_BOTTOM_Y_M) / ARCH_RADIUS_M);

// ---- small parts (the sizes the brief gives; the rest are chosen and fitted against spark-reference.png) ----------

/** The dark block under the body: 1.1 wide, 0.26 high, from z -1.8 to 1.85. */
export const UNDER_BODY = { width: 1.1, yMin: 0.01, yMax: 0.27, zMin: -1.8, zMax: 1.85 } as const;

/** Thin dark bars on both sides at z 0.6 and -0.4 (none over the wheel arches). The sizes are chosen. */
export const DOOR_BARS = { zs: [0.6, -0.4], depth: 0.02, yMin: 0.3, yMax: 0.86, outerX: 0.897 } as const;

/** Two small mirrors, one on each side by the front of the cabin. The sizes are chosen. */
export const MIRRORS = [
  { x: 0.8, y: 0.98, z: 0.8, sizeX: 0.1, sizeY: 0.07, sizeZ: 0.12 },
  { x: -0.8, y: 0.98, z: 0.8, sizeX: 0.1, sizeY: 0.07, sizeZ: 0.12 },
] as const;

/** The spoiler lip at the roof end: 1.25 x 0.05 x 0.14, its top below y 1.4. */
export const SPOILER_LIP = { width: 1.25, height: 0.05, depth: 0.14, centreY: 1.365, centreZ: -1.66 } as const;

/** The rear lower trim, a thin dark plate behind the body. The sizes are chosen. */
export const REAR_TRIM = { width: 1.4, yMin: 0.28, yMax: 0.36, zMin: -2.17, zMax: -2.14 } as const;

/** The grille is 1.0 wide and 0.17 high on the front. */
export const GRILLE_WIDTH_M = 1.0;
const GRILLE_HEIGHT_M = 0.17;

/** The wheels: radius 0.34, width 0.22, centres at x +-0.76 and z +-1.3. The outer rim face is at x 0.88. */
export const WHEELS = {
  radius: 0.34,
  width: 0.22,
  centreX: 0.76,
  centreY: 0.34,
  centreZ: 1.3,
  rimRadius: 0.25,
  hubRadius: 0.05,
  spokes: 5,
  /** The rim disc and the spokes stand this far outside the tyre's outer face. */
  rimProud: 0.01,
} as const;

// ---- plates on the body surface (lights, grille, hood line) -------------------------------------------------------

/** A plate's centre is sunk this far into the outline (12 mm), along the normal. */
export const PLATE_SINK_M = 0.012;
/** A plate is this thick, so its outer face is 3 mm proud of the outline. */
export const PLATE_THICKNESS_M = 0.03;

export type PlateName = 'headlight' | 'fog-light' | 'tail-light' | 'grille' | 'hood-line';

/**
 * A thin plate lying ON the body surface, never in the air: it is placed by a segment of BODY_OUTLINE and a fraction
 * `t` along it, so its position always comes from the outline (the first prototype put the lights in the air).
 */
export interface PlateSpec {
  readonly name: PlateName;
  readonly colour: string;
  /** Size across the car (x). */
  readonly width: number;
  /** Size along the outline segment. */
  readonly height: number;
  /** The segment of BODY_OUTLINE, from point `segment` to the next point (the last segment closes the outline). */
  readonly segment: number;
  /** How far along the segment the centre is, from 0 to 1. */
  readonly t: number;
  /** The centre's x (the plate is also made at -x when `mirrored`). 0 is on the centre line. */
  readonly centreX: number;
  readonly mirrored: boolean;
  /** The outer end is turned back, in the plane of the surface, by this angle in radians (the headlights). See plateAxes. */
  readonly turnBackRad: number;
}

/**
 * The lights, the grille and the hood line. Order: headlights, fog lights, tail lights, grille, hood line.
 * Segments of BODY_OUTLINE: 6 is the sloping nose (1.50, 0.88) to (1.98, 0.78); 8 is the bumper face (2.14, 0.64) to
 * (2.15, 0.42); 1 is the tail (-2.15, 0.40) to (-2.15, 0.74); 5 is the hood (0.90, 0.92) to (1.50, 0.88).
 */
export const PLATES: readonly PlateSpec[] = [
  { name: 'headlight', colour: CAR_COLOURS.headlight, width: 0.4, height: 0.06, segment: 6, t: 0.8, centreX: 0.5, mirrored: true, turnBackRad: 0.13 },
  { name: 'fog-light', colour: CAR_COLOURS.fogLight, width: 0.14, height: 0.07, segment: 8, t: 0.6, centreX: 0.58, mirrored: true, turnBackRad: 0 },
  { name: 'tail-light', colour: CAR_COLOURS.tailLight, width: 0.4, height: 0.1, segment: 1, t: 0.6, centreX: 0.48, mirrored: true, turnBackRad: 0 },
  { name: 'grille', colour: CAR_COLOURS.trim, width: GRILLE_WIDTH_M, height: GRILLE_HEIGHT_M, segment: 8, t: 0.5, centreX: 0, mirrored: false, turnBackRad: 0 },
  { name: 'hood-line', colour: CAR_COLOURS.trim, width: 1.2, height: 0.012, segment: 5, t: 0.55, centreX: 0, mirrored: false, turnBackRad: 0 },
];

// ---- small maths --------------------------------------------------------------------------------------------------

/** `value` held between 0 and 1. */
export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** The smooth step from 0 at `edge0` to 1 at `edge1` (3t^2 - 2t^3). Throws an Error naming equal or non-finite edges. */
export function smoothstep(x: number, edge0: number, edge1: number): number {
  if (!Number.isFinite(edge0) || !Number.isFinite(edge1) || edge0 === edge1) {
    throw new Error(`smoothstep: the edges must be two different numbers, got ${String(edge0)} and ${String(edge1)}`);
  }
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** The x scale of the body at `z`: 1 up to |z| 1.3, then narrowing to 0.91 at |z| 2.15. */
export function bodyHalfWidthScale(z: number): number {
  return 1 - BODY_NARROW_AMOUNT * smoothstep(Math.abs(z), BODY_NARROW_FROM_Z, BODY_NARROW_TO_Z);
}

/** The x scale of the cabin at height `y`: 1 up to y 0.89, then narrowing to 0.8 at y 1.39. */
export function cabinWidthScale(y: number): number {
  return 1 - CABIN_NARROW_AMOUNT * clamp01((y - CABIN_NARROW_FROM_Y) / CABIN_NARROW_RANGE_Y);
}

// ---- polygons -----------------------------------------------------------------------------------------------------

/** The signed area of a polygon (z to the right, y up): positive counter-clockwise, negative clockwise. */
export function polygonSignedArea(points: readonly Point2[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i] as Point2;
    const b = points[(i + 1) % points.length] as Point2;
    sum += a.z * b.y - b.z * a.y;
  }
  return sum / 2;
}

const ORIENT_EPSILON = 1e-12;

/** Twice the signed area of the triangle a, b, c: positive when c is left of the line a to b. */
function orient(a: Point2, b: Point2, c: Point2): number {
  const value = (b.z - a.z) * (c.y - a.y) - (b.y - a.y) * (c.z - a.z);
  return Math.abs(value) < ORIENT_EPSILON ? 0 : value;
}

/** True when the segments a-b and c-d cross at one point inside both (not at an end, not when parallel). */
export function segmentsCross(a: Point2, b: Point2, c: Point2, d: Point2): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function onSegment(a: Point2, b: Point2, c: Point2): boolean {
  return (
    Math.min(a.z, b.z) - ORIENT_EPSILON <= c.z &&
    c.z <= Math.max(a.z, b.z) + ORIENT_EPSILON &&
    Math.min(a.y, b.y) - ORIENT_EPSILON <= c.y &&
    c.y <= Math.max(a.y, b.y) + ORIENT_EPSILON
  );
}

/** True when the segments a-b and c-d share any point (a crossing, a touch or an overlap). */
function segmentsTouch(a: Point2, b: Point2, c: Point2, d: Point2): boolean {
  if (segmentsCross(a, b, c, d)) return true;
  if (orient(a, b, c) === 0 && onSegment(a, b, c)) return true;
  if (orient(a, b, d) === 0 && onSegment(a, b, d)) return true;
  if (orient(c, d, a) === 0 && onSegment(c, d, a)) return true;
  if (orient(c, d, b) === 0 && onSegment(c, d, b)) return true;
  return false;
}

/**
 * True when no two edges of the closed polygon share a point except edges that meet at a vertex: a simple polygon,
 * with no crossing or touching edge. Needs at least three points.
 */
export function polygonIsSimple(points: readonly Point2[]): boolean {
  const n = points.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (adjacent) continue;
      if (segmentsTouch(points[i] as Point2, points[(i + 1) % n] as Point2, points[j] as Point2, points[(j + 1) % n] as Point2)) {
        return false;
      }
    }
  }
  return true;
}

/** True when `p` is inside the closed polygon (even-odd rule, a ray toward +z). A point on the edge may go either way. */
export function pointInPolygon(p: Point2, polygon: readonly Point2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i] as Point2;
    const b = polygon[j] as Point2;
    if (a.y > p.y !== b.y > p.y && p.z < ((b.z - a.z) * (p.y - a.y)) / (b.y - a.y) + a.z) inside = !inside;
  }
  return inside;
}

function distanceToSegment(p: Point2, a: Point2, b: Point2): number {
  const dz = b.z - a.z;
  const dy = b.y - a.y;
  const lengthSquared = dz * dz + dy * dy;
  const t = lengthSquared === 0 ? 0 : clamp01(((p.z - a.z) * dz + (p.y - a.y) * dy) / lengthSquared);
  return Math.hypot(p.z - (a.z + t * dz), p.y - (a.y + t * dy));
}

/** The shortest distance from `p` to the edges of the closed polygon. */
export function distanceToPolygon(p: Point2, polygon: readonly Point2[]): number {
  let best = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const d = distanceToSegment(p, polygon[i] as Point2, polygon[(i + 1) % polygon.length] as Point2);
    if (d < best) best = d;
  }
  return best;
}

// ---- the top edge of the body -------------------------------------------------------------------------------------

// The points of BODY_OUTLINE from the rear top corner (-2.15, 0.74) to the front top corner (2.14, 0.64): z only increases.
const TOP_EDGE: readonly Point2[] = BODY_OUTLINE.slice(2, 9);

function topEdgeSegment(name: string, z: number): { readonly a: Point2; readonly b: Point2 } {
  const first = TOP_EDGE[0] as Point2;
  const last = TOP_EDGE[TOP_EDGE.length - 1] as Point2;
  if (!Number.isFinite(z) || z < first.z || z > last.z) {
    throw new Error(`${name}: z must be a number from ${first.z} to ${last.z}, got ${String(z)}`);
  }
  for (let i = 0; i + 1 < TOP_EDGE.length; i++) {
    const a = TOP_EDGE[i] as Point2;
    const b = TOP_EDGE[i + 1] as Point2;
    if (z >= a.z && z <= b.z) return { a, b };
  }
  throw new Error(`${name}: no top edge segment at z ${String(z)}`);
}

/** The height of the top edge of the body at `z` (from -2.15 to 2.14). Throws an Error naming a z outside that range. */
export function outlineYAt(z: number): number {
  const { a, b } = topEdgeSegment('outlineYAt', z);
  return a.y + ((b.y - a.y) * (z - a.z)) / (b.z - a.z);
}

/** The slope dy/dz of the top edge of the body at `z` (from -2.15 to 2.14). Throws an Error naming a z outside that range. */
export function outlineSlopeAt(z: number): number {
  const { a, b } = topEdgeSegment('outlineSlopeAt', z);
  return (b.y - a.y) / (b.z - a.z);
}

/**
 * The corners of `outline` moved outward by `distance`, so that every edge is `distance` away from where it was and the
 * corners are the mitres: each corner moves by distance x (n1 + n2) / (1 + n1 . n2), where n1 and n2 are the outward unit
 * normals of the two edges that meet there. This is the outline of a shape with a bevel of size `distance` (the side
 * walls of the extruded body and cabin, task 36.4.9c). The winding of the outline decides which side is outward. Throws an
 * Error when there are fewer than three corners, an edge has no length, or two edges turn straight back.
 */
export function outlineOffsetCorners(outline: readonly Point2[], distance: number): Point2[] {
  const n = outline.length;
  if (n < 3) throw new Error(`outlineOffsetCorners: needs at least 3 corners, got ${n}`);
  const clockwise = polygonSignedArea(outline) < 0;
  const normalOf = (a: Point2, b: Point2): Point2 => {
    const length = Math.hypot(b.z - a.z, b.y - a.y);
    if (length === 0) throw new Error(`outlineOffsetCorners: an edge has no length at (${a.z}, ${a.y})`);
    const dz = (b.z - a.z) / length;
    const dy = (b.y - a.y) / length;
    // The outside is on the left of the direction of travel for a clockwise outline, on the right for a counter-clockwise one.
    return clockwise ? point(-dy, dz) : point(dy, -dz);
  };
  const corners: Point2[] = [];
  for (let i = 0; i < n; i++) {
    const previous = outline[(i + n - 1) % n] as Point2;
    const current = outline[i] as Point2;
    const next = outline[(i + 1) % n] as Point2;
    const n1 = normalOf(previous, current);
    const n2 = normalOf(current, next);
    const k = 1 + n1.z * n2.z + n1.y * n2.y;
    if (k < 1e-9) throw new Error(`outlineOffsetCorners: two edges turn straight back at (${current.z}, ${current.y})`);
    corners.push(point(current.z + (distance * (n1.z + n2.z)) / k, current.y + (distance * (n1.y + n2.y)) / k));
  }
  return corners;
}

// ---- the arches ---------------------------------------------------------------------------------------------------

/**
 * The points of a wheel arch centred at `centreZ`, from the left end (centreZ - 0.414, 0.27) over the top
 * (centreZ, 0.76) to the right end (centreZ + 0.414, 0.27): `segments` equal steps of the circle, so `segments + 1`
 * points. The circle is cut by the body bottom 0.07 below its centre, so the arch starts and ends at the body bottom and
 * bulges slightly outward (to centreZ +- 0.42) before it curves over the top: z is not strictly increasing, it steps back
 * by a few millimetres near the two ends. Throws an Error naming `segments` when it is not a whole number of 2 or more.
 */
export function archPoints(centreZ: number, segments: number): Point2[] {
  if (!Number.isInteger(segments) || segments < 2) {
    throw new Error(`archPoints: segments must be a whole number of 2 or more, got ${String(segments)}`);
  }
  const start = Math.PI + ARCH_END_ANGLE_RAD;
  const sweep = Math.PI + 2 * ARCH_END_ANGLE_RAD;
  const points: Point2[] = [];
  for (let i = 0; i <= segments; i++) {
    const angle = start - (sweep * i) / segments;
    points.push(point(centreZ + ARCH_RADIUS_M * Math.cos(angle), ARCH_CENTRE_Y_M + ARCH_RADIUS_M * Math.sin(angle)));
  }
  return points;
}

/**
 * The body outline with both wheel arches cut into the bottom edge: the outline points, then the front arch and the rear
 * arch from the front to the back (the bottom edge is walked from z 2.09 to z -2.12, so the winding stays the same).
 */
export function bodyOutlineWithArches(segments: number): Point2[] {
  const front = archPoints(ARCH_CENTRE_Z_M, segments).reverse();
  const rear = archPoints(-ARCH_CENTRE_Z_M, segments).reverse();
  return [...BODY_OUTLINE, ...front, ...rear];
}

// ---- plates on the surface ----------------------------------------------------------------------------------------

const BODY_IS_CLOCKWISE = polygonSignedArea(BODY_OUTLINE) < 0;

function outlineSegmentPoints(segment: number): { readonly a: Point2; readonly b: Point2 } {
  if (!Number.isInteger(segment) || segment < 0 || segment >= BODY_OUTLINE.length) {
    throw new Error(`outline segment must be a whole number from 0 to ${BODY_OUTLINE.length - 1}, got ${String(segment)}`);
  }
  return { a: BODY_OUTLINE[segment] as Point2, b: BODY_OUTLINE[(segment + 1) % BODY_OUTLINE.length] as Point2 };
}

/** The length of a segment of BODY_OUTLINE, in metres. Throws an Error naming a segment number that does not exist. */
export function outlineSegmentLength(segment: number): number {
  const { a, b } = outlineSegmentPoints(segment);
  return Math.hypot(b.z - a.z, b.y - a.y);
}

/** The unit direction along a segment of BODY_OUTLINE and its unit outward normal, as (z, y) pairs. */
function segmentFrame(segment: number): { readonly dz: number; readonly dy: number; readonly nz: number; readonly ny: number } {
  const { a, b } = outlineSegmentPoints(segment);
  const length = Math.hypot(b.z - a.z, b.y - a.y);
  const dz = (b.z - a.z) / length;
  const dy = (b.y - a.y) / length;
  // For a clockwise outline the outside is on the left of the direction of travel.
  return BODY_IS_CLOCKWISE ? { dz, dy, nz: -dy, ny: dz } : { dz, dy, nz: dy, ny: -dz };
}

/**
 * The unit direction (dz, dy) along a segment of BODY_OUTLINE and its unit outward normal (nz, ny), for placing a plate
 * (task 36.4.9c). Throws an Error naming a segment number that does not exist.
 */
export function outlineSegmentFrame(segment: number): { readonly dz: number; readonly dy: number; readonly nz: number; readonly ny: number } {
  return segmentFrame(segment);
}

/**
 * The centre of a plate in (z, y). The real surface of the body is the outline moved outward by EDGE_ROUND_SIDE_M (the side
 * walls of the bevelled extrusion), so the centre is the point `t` along its segment, moved out by that bevel and then
 * PLATE_SINK_M back into the body, along the outward normal: 12 mm below the real surface, and (with the plate 30 mm
 * thick) 3 mm proud of it. Found against the plain outline, a plate would be buried 12 mm (the first version did that).
 */
export function plateCentre(spec: PlateSpec): Point2 {
  const { a, b } = outlineSegmentPoints(spec.segment);
  const frame = segmentFrame(spec.segment);
  const lift = EDGE_ROUND_SIDE_M - PLATE_SINK_M;
  return point(
    a.z + (b.z - a.z) * spec.t + frame.nz * lift,
    a.y + (b.y - a.y) * spec.t + frame.ny * lift,
  );
}

/** A direction in the car's frame (x across, y up, z along). */
export interface Direction3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** The three unit axes of a plate: across the car, along the segment, and out of the surface. They are at right angles. */
export interface PlateAxes {
  readonly across: Direction3;
  readonly along: Direction3;
  readonly normal: Direction3;
}

/**
 * The axes of a plate on `side` of the car (+1 is the +x side, -1 the other; a plate that is not mirrored uses +1). The
 * outer end of the plate is turned back by `turnBackRad` IN THE PLANE OF THE SURFACE (about the outward normal), so the
 * whole plate stays on the surface: across = cos(a) x - side sin(a) d, along = cos(a) d + side sin(a) x, where d is the
 * direction along the segment (z, y) and x is the car's x axis. The first version turned it about the vertical axis, which
 * tilts the plate against a sloping surface and sinks its outer end.
 */
export function plateAxes(spec: PlateSpec, side: 1 | -1): PlateAxes {
  const frame = segmentFrame(spec.segment);
  const cos = Math.cos(spec.turnBackRad);
  const sin = Math.sin(spec.turnBackRad);
  return {
    across: { x: cos, y: -side * sin * frame.dy, z: -side * sin * frame.dz },
    along: { x: side * sin, y: cos * frame.dy, z: cos * frame.dz },
    normal: { x: 0, y: frame.ny, z: frame.nz },
  };
}

/** The eight corners of a plate on `side` of the car, in the car's frame (x, y, z). */
export function plateCorners(spec: PlateSpec, side: 1 | -1): Direction3[] {
  const centre = plateCentre(spec);
  const axes = plateAxes(spec, side);
  const halves = [spec.width / 2, spec.height / 2, PLATE_THICKNESS_M / 2];
  const list = [axes.across, axes.along, axes.normal];
  const corners: Direction3[] = [];
  for (const sa of [-1, 1]) {
    for (const sb of [-1, 1]) {
      for (const sc of [-1, 1]) {
        const signs = [sa, sb, sc];
        let x = side * spec.centreX;
        let y = centre.y;
        let z = centre.z;
        for (let i = 0; i < 3; i++) {
          const axis = list[i] as Direction3;
          const amount = (signs[i] as number) * (halves[i] as number);
          x += amount * axis.x;
          y += amount * axis.y;
          z += amount * axis.z;
        }
        corners.push({ x, y, z });
      }
    }
  }
  return corners;
}

// ---- the extents of the whole car ---------------------------------------------------------------------------------

export interface CarExtents {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/**
 * The smallest box around every part of the car: the body and the cabin (their outlines, the narrowing, the rounded
 * edge), the under-body block, the door bars, the mirrors, the spoiler lip, the rear trim, the wheels (the tyre and the
 * rim face) and every plate (its eight corners on each side). The body and cabin are exact for the extruded mesh, including
 * the mitred corners of the bevel. The result must lie inside the car box (|x| 0.9, y 0 to 1.4, |z| 2.2).
 */
export function carExtents(): CarExtents {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const include = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    minX = Math.min(minX, x0, x1);
    maxX = Math.max(maxX, x0, x1);
    minY = Math.min(minY, y0, y1);
    maxY = Math.max(maxY, y0, y1);
    minZ = Math.min(minZ, z0, z1);
    maxZ = Math.max(maxZ, z0, z1);
  };

  // The body and the cabin: the widest the scale allows is 1; the edge adds EDGE_ROUND_X_M to each side of the width (x), and
  // the side walls are the outline moved out by EDGE_ROUND_SIDE_M with mitred corners (outlineOffsetCorners), so a sharp
  // corner reaches a little further than the plain 0.015.
  const outlineBox = (outline: readonly Point2[], halfWidth: number): void => {
    for (const p of outlineOffsetCorners(outline, EDGE_ROUND_SIDE_M)) {
      include(-halfWidth - EDGE_ROUND_X_M, halfWidth + EDGE_ROUND_X_M, p.y, p.y, p.z, p.z);
    }
  };
  outlineBox(BODY_OUTLINE, BODY_WIDTH_M / 2);
  outlineBox(CABIN_OUTLINE, CABIN_WIDTH_M / 2);

  include(-UNDER_BODY.width / 2, UNDER_BODY.width / 2, UNDER_BODY.yMin, UNDER_BODY.yMax, UNDER_BODY.zMin, UNDER_BODY.zMax);

  for (const z of DOOR_BARS.zs) {
    include(-DOOR_BARS.outerX, DOOR_BARS.outerX, DOOR_BARS.yMin, DOOR_BARS.yMax, z - DOOR_BARS.depth / 2, z + DOOR_BARS.depth / 2);
  }

  for (const m of MIRRORS) {
    include(m.x - m.sizeX / 2, m.x + m.sizeX / 2, m.y - m.sizeY / 2, m.y + m.sizeY / 2, m.z - m.sizeZ / 2, m.z + m.sizeZ / 2);
  }

  include(
    -SPOILER_LIP.width / 2,
    SPOILER_LIP.width / 2,
    SPOILER_LIP.centreY - SPOILER_LIP.height / 2,
    SPOILER_LIP.centreY + SPOILER_LIP.height / 2,
    SPOILER_LIP.centreZ - SPOILER_LIP.depth / 2,
    SPOILER_LIP.centreZ + SPOILER_LIP.depth / 2,
  );

  include(-REAR_TRIM.width / 2, REAR_TRIM.width / 2, REAR_TRIM.yMin, REAR_TRIM.yMax, REAR_TRIM.zMin, REAR_TRIM.zMax);

  const wheelOuterX = WHEELS.centreX + WHEELS.width / 2 + WHEELS.rimProud;
  include(
    -wheelOuterX,
    wheelOuterX,
    WHEELS.centreY - WHEELS.radius,
    WHEELS.centreY + WHEELS.radius,
    -WHEELS.centreZ - WHEELS.radius,
    WHEELS.centreZ + WHEELS.radius,
  );

  for (const plate of PLATES) {
    const sides: ReadonlyArray<1 | -1> = plate.mirrored ? [1, -1] : [1];
    for (const side of sides) {
      for (const c of plateCorners(plate, side)) include(c.x, c.x, c.y, c.y, c.z, c.z);
    }
  }

  return { minX, maxX, minY, maxY, minZ, maxZ };
}
