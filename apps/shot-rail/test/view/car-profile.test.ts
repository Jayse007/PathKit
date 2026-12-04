/// <reference types="vite/client" />
// The Spark car's shape data and its pure rules (task 36.4.9a: design R10, restyle-brief.md section 7, Requirements
// 3.1, 3.19, 3.20). Every expected value is written by hand from the brief: the outlines, the arch circle, the sizes,
// the colours and the scale numbers. Nothing here is read from the code under test except through its own functions.
//
// Reading used for the rounded edge (the brief says "a 0.035 rounded edge" and also that the prototype measured |x| 0.89,
// y up to 1.395 and z from -2.17 to 2.171): the 0.035 is the bevel along the width (x), and the bevel in the side view
// (y and z) is 0.015. With 0.035 everywhere the roof, 1.38 + 0.035 = 1.415, would be above the 1.4 limit. The extents
// tests below check the brief's measured values to within 0.01, so a wrong reading shows.
//
// Source lines these tests should catch:
//   - raise the spoiler lip so its top is 1.41, or move a wheel to x 0.80;
//   - put a headlight where outlineYAt is 0.1 m lower, or any light further than 12 mm from the outline;
//   - a body or cabin outline with a crossing edge, or an arch that reaches the top edge;
//   - a colour literal in car-profile.ts, or the body colour written in a second place.
import { describe, expect, it } from 'vitest';
import {
  CAR_HALF_EXTENT_X,
  CAR_HALF_EXTENT_Y,
  CAR_HALF_EXTENT_Z,
} from '../../src/logic/constants.js';
import { contrastRatio } from '../../src/logic/contrast.js';
import {
  ARCH_CENTRE_Z_M,
  BODY_OUTLINE,
  CABIN_OUTLINE,
  CAR_COLOURS,
  DOOR_BARS,
  GRILLE_WIDTH_M,
  MIRRORS,
  PLATES,
  REAR_TRIM,
  SPOILER_LIP,
  UNDER_BODY,
  WHEELS,
  archPoints,
  bodyHalfWidthScale,
  bodyOutlineWithArches,
  cabinWidthScale,
  carExtents,
  clamp01,
  distanceToPolygon,
  outlineOffsetCorners,
  outlineSegmentFrame,
  outlineSegmentLength,
  outlineSlopeAt,
  plateAxes,
  outlineYAt,
  plateCentre,
  pointInPolygon,
  polygonIsSimple,
  polygonSignedArea,
  segmentsCross,
  smoothstep,
} from '../../src/view/car-profile.js';
import { ROAD } from '../../src/view/palette.js';
import type { Point2 } from '../../src/view/car-profile.js';

const viewFiles = import.meta.glob('../../src/view/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const viewSource = (file: string): string => {
  const found = Object.entries(viewFiles).find(([path]) => (path.split('/').pop() ?? path) === file);
  if (found === undefined) throw new Error(`no view file ${file}`);
  return found[1];
};
const P = (z: number, y: number): Point2 => ({ z, y });

describe('the car box', () => {
  it('the constants are the half sizes of the box 1.8 x 1.4 x 4.4 (Requirement 3.19)', () => {
    expect(CAR_HALF_EXTENT_X).toBe(0.9);
    expect(CAR_HALF_EXTENT_Y).toBe(0.7);
    expect(CAR_HALF_EXTENT_Z).toBe(2.2);
  });

  it('every part is inside the box: |x| <= 0.9, y from 0 to 1.4 and |z| <= 2.2', () => {
    const e = carExtents();
    expect(Math.max(Math.abs(e.minX), Math.abs(e.maxX))).toBeLessThanOrEqual(0.9);
    expect(e.minY).toBeGreaterThanOrEqual(0);
    expect(e.maxY).toBeLessThanOrEqual(1.4);
    expect(Math.max(Math.abs(e.minZ), Math.abs(e.maxZ))).toBeLessThanOrEqual(2.2);
  });

  it('the extents reproduce the prototype of the brief (|x| 0.89, y up to 1.395, z about -2.17 to 2.17), each within 0.01', () => {
    const e = carExtents();
    expect(Math.abs(Math.max(Math.abs(e.minX), Math.abs(e.maxX)) - 0.89)).toBeLessThan(0.01);
    expect(e.maxY).toBeCloseTo(1.395, 9);
    expect(Math.abs(e.minZ - -2.17)).toBeLessThan(0.01);
    expect(Math.abs(e.maxZ - 2.17)).toBeLessThan(0.01);
  });

  it('the car stands on the ground: the lowest point is y 0 (the tyres)', () => {
    expect(carExtents().minY).toBeCloseTo(0, 9);
  });

  it('the car is symmetric left to right', () => {
    const e = carExtents();
    expect(e.minX).toBeCloseTo(-e.maxX, 9);
  });
});

describe('the outlines (restyle-brief.md section 7)', () => {
  it('the body outline is the eleven points of the brief, in order', () => {
    expect(BODY_OUTLINE).toEqual([
      P(-2.12, 0.27), P(-2.15, 0.4), P(-2.15, 0.74), P(-2.08, 0.9), P(-1.0, 0.92), P(0.9, 0.92),
      P(1.5, 0.88), P(1.98, 0.78), P(2.14, 0.64), P(2.15, 0.42), P(2.09, 0.27),
    ]);
  });

  it('the cabin outline is the five points of the brief, in order', () => {
    expect(CABIN_OUTLINE).toEqual([P(0.95, 0.89), P(0.3, 1.38), P(-1.6, 1.38), P(-2.05, 1.05), P(-2.08, 0.89)]);
  });

  it('polygonSignedArea: a unit square is +1 turned counter-clockwise and -1 turned clockwise', () => {
    expect(polygonSignedArea([P(0, 0), P(1, 0), P(1, 1), P(0, 1)])).toBeCloseTo(1, 12);
    expect(polygonSignedArea([P(0, 0), P(0, 1), P(1, 1), P(1, 0)])).toBeCloseTo(-1, 12);
  });

  it('segmentsCross is true for an X, false for a T-touch and for parallel segments', () => {
    expect(segmentsCross(P(0, 0), P(2, 2), P(0, 2), P(2, 0))).toBe(true);
    expect(segmentsCross(P(0, 0), P(2, 0), P(1, 0), P(1, 1))).toBe(false);
    expect(segmentsCross(P(0, 0), P(2, 0), P(0, 1), P(2, 1))).toBe(false);
  });

  it('polygonIsSimple: a square is simple and a bow-tie is not', () => {
    expect(polygonIsSimple([P(0, 0), P(1, 0), P(1, 1), P(0, 1)])).toBe(true);
    expect(polygonIsSimple([P(0, 0), P(1, 1), P(1, 0), P(0, 1)])).toBe(false);
  });

  it('the body outline has no crossing edge and one winding (clockwise: the area is negative)', () => {
    expect(polygonIsSimple(BODY_OUTLINE)).toBe(true);
    expect(polygonSignedArea(BODY_OUTLINE)).toBeLessThan(0);
  });

  it('the cabin outline has no crossing edge and one winding (counter-clockwise: the area is positive)', () => {
    expect(polygonIsSimple(CABIN_OUTLINE)).toBe(true);
    expect(polygonSignedArea(CABIN_OUTLINE)).toBeGreaterThan(0);
  });

  it('the body with its arches is a simple polygon with the same winding, for several arc detail levels', () => {
    for (const segments of [2, 4, 8, 12, 16, 24, 32]) {
      const outline = bodyOutlineWithArches(segments);
      expect(polygonIsSimple(outline), `${segments} segments`).toBe(true);
      expect(polygonSignedArea(outline)).toBeLessThan(0);
      // 11 outline points and, for each of the two arches, segments + 1 points.
      expect(outline.length).toBe(11 + 2 * (segments + 1));
    }
  });

  it('the arches take area out of the body: the area shrinks, but by less than the area of the two full circles', () => {
    const plain = Math.abs(polygonSignedArea(BODY_OUTLINE));
    const cut = Math.abs(polygonSignedArea(bodyOutlineWithArches(32)));
    const circle = Math.PI * 0.42 * 0.42;
    expect(cut).toBeLessThan(plain);
    expect(plain - cut).toBeLessThan(2 * circle);
    expect(plain - cut).toBeGreaterThan(0.5 * 2 * circle); // most of each circle (the part above y 0.27) is cut
  });
});

describe('outlineOffsetCorners: the outline moved out by a bevel, with mitred corners (task 36.4.9c fix)', () => {
  it('a unit square offset by 0.1 has its corners at -0.1 and 1.1, whichever way it is wound', () => {
    const ccw = outlineOffsetCorners([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], 0.1);
    const expected = [P(-0.1, -0.1), P(1.1, -0.1), P(1.1, 1.1), P(-0.1, 1.1)];
    for (let i = 0; i < 4; i++) {
      expect(ccw[i]?.z).toBeCloseTo(expected[i]?.z ?? 0, 12);
      expect(ccw[i]?.y).toBeCloseTo(expected[i]?.y ?? 0, 12);
    }
    const cw = outlineOffsetCorners([P(0, 0), P(0, 1), P(1, 1), P(1, 0)], 0.1); // the same square, the other way round
    const cwExpected = [P(-0.1, -0.1), P(-0.1, 1.1), P(1.1, 1.1), P(1.1, -0.1)];
    for (let i = 0; i < 4; i++) {
      expect(cw[i]?.z).toBeCloseTo(cwExpected[i]?.z ?? 0, 12);
      expect(cw[i]?.y).toBeCloseTo(cwExpected[i]?.y ?? 0, 12);
    }
  });

  it('every edge of the offset body outline is parallel to its original edge and 0.015 outside it', () => {
    const offset = outlineOffsetCorners(BODY_OUTLINE, 0.015);
    for (let i = 0; i < BODY_OUTLINE.length; i++) {
      const a = BODY_OUTLINE[i] as Point2;
      const b = BODY_OUTLINE[(i + 1) % BODY_OUTLINE.length] as Point2;
      const length = Math.hypot(b.z - a.z, b.y - a.y);
      const frame = outlineSegmentFrame(i);
      for (const corner of [offset[i], offset[(i + 1) % BODY_OUTLINE.length]] as Point2[]) {
        // The distance outside the original edge, along its outward normal, is 0.015 for both ends of the offset edge.
        expect((corner.z - a.z) * frame.nz + (corner.y - a.y) * frame.ny, `edge ${i}`).toBeCloseTo(0.015, 9);
      }
      const c0 = offset[i] as Point2;
      const c1 = offset[(i + 1) % BODY_OUTLINE.length] as Point2;
      // parallel: the cross product of the two directions is 0
      expect(((c1.z - c0.z) * (b.y - a.y) - (c1.y - c0.y) * (b.z - a.z)) / length, `edge ${i}`).toBeCloseTo(0, 9);
    }
  });

  it('the front corner (2.15, 0.42) moves to (2.165132, 0.417441): a sharp corner reaches further than 0.015, worked out by hand', () => {
    // n1 = (0.998968, 0.045408), n2 = (0.928477, -0.371391), n1 . n2 = 0.910655, so the corner moves by
    // 0.015 x (1.927445, -0.325983) / 1.910655 = (0.015132, -0.002559).
    const corner = outlineOffsetCorners(BODY_OUTLINE, 0.015)[9] as Point2;
    expect(corner.z).toBeCloseTo(2.165132, 5);
    expect(corner.y).toBeCloseTo(0.417441, 5);
  });

  it('the extents use the mitres and the plates: front 2.16684 (the lower grille corner, 3 mm proud of the bumper face; the body corner is 2.165132), rear -2.17 (the trim), roof 1.395', () => {
    // The grille centre is (2.147997, 0.530136); its lower corner is 0.085 along the segment (0.045408, -0.998968) and 0.015
    // out along the normal (0.998968, 0.045408): z = 2.147997 + 0.003860 + 0.014985 = 2.166842.
    const e = carExtents();
    expect(e.maxZ).toBeCloseTo(2.16684, 4);
    expect(e.maxZ).toBeGreaterThan(2.165132);
    expect(e.minZ).toBeCloseTo(-2.17, 9);
    expect(e.maxY).toBeCloseTo(1.395, 9);
  });

  it('throws an Error for fewer than three corners, an edge with no length, and two edges that turn straight back', () => {
    expect(() => outlineOffsetCorners([P(0, 0), P(1, 0)], 0.1)).toThrowError('2');
    expect(() => outlineOffsetCorners([P(0, 0), P(0, 0), P(1, 1)], 0.1)).toThrowError(/no length/);
    expect(() => outlineOffsetCorners([P(0, 0), P(1, 0), P(0, 0)], 0.1)).toThrowError(/straight back|no length/);
  });
});

describe('the wheel arches', () => {
  // The circle of radius 0.42 centred at y 0.34 meets y 0.27 at z = centre +- sqrt(0.42^2 - 0.07^2) = +- 0.41413.
  it('an arch of eight segments runs from (centre - 0.41413, 0.27) over the top (centre, 0.76) to (centre + 0.41413, 0.27)', () => {
    const arc = archPoints(1.3, 8);
    expect(arc.length).toBe(9);
    expect(arc[0]?.z).toBeCloseTo(1.3 - 0.41413, 4);
    expect(arc[0]?.y).toBeCloseTo(0.27, 9);
    expect(arc[4]?.z).toBeCloseTo(1.3, 9);
    expect(arc[4]?.y).toBeCloseTo(0.76, 9);
    expect(arc[8]?.z).toBeCloseTo(1.3 + 0.41413, 4);
    expect(arc[8]?.y).toBeCloseTo(0.27, 9);
  });

  // The circle (radius 0.42, centre y 0.34) is cut by the body bottom at y 0.27, 0.07 below its centre. So each end of the
  // arch is on the body bottom, and the arch bulges out to z = centre +- 0.42 before it curves over the top. That is the
  // correct shape of a wheel arch, and it means z is NOT strictly increasing along the points.
  it('twelve segments: starts and ends on the body bottom, tops out at the middle, stays on the circle, and the rear arch is the same shape at -1.3', () => {
    const front = archPoints(1.3, 12);
    const rear = archPoints(-1.3, 12);
    expect(front.length).toBe(13);
    expect(front[0]?.z).toBeCloseTo(1.3 - 0.41413, 4);
    expect(front[0]?.y).toBeCloseTo(0.27, 9);
    expect(front[6]?.z).toBeCloseTo(1.3, 9);
    expect(front[6]?.y).toBeCloseTo(0.76, 9);
    expect(front[12]?.z).toBeCloseTo(1.3 + 0.41413, 4);
    expect(front[12]?.y).toBeCloseTo(0.27, 9);
    for (const p of front) {
      expect(p.y).toBeGreaterThanOrEqual(0.27 - 1e-9); // nothing below the body bottom
      expect(Math.hypot(p.z - 1.3, p.y - 0.34)).toBeLessThanOrEqual(0.42 + 1e-9); // nothing further than the radius
    }
    for (let i = 0; i < front.length; i++) {
      expect(rear[i]?.z).toBeCloseTo((front[i]?.z ?? 0) - 2.6, 9);
      expect(rear[i]?.y).toBeCloseTo(front[i]?.y ?? 0, 9);
    }
  });

  it('z steps back by at most 0.01 (the bulge), only in the first two or last two steps, for several detail levels', () => {
    for (const segments of [8, 12, 16, 24, 32]) {
      const arc = archPoints(1.3, segments);
      for (let i = 1; i < arc.length; i++) {
        const step = (arc[i]?.z ?? 0) - (arc[i - 1]?.z ?? 0);
        expect(step, `${segments} segments, step ${i}`).toBeGreaterThanOrEqual(-0.01);
        // Away from the two ends the arch only goes forward.
        if (i > 2 && i < segments - 1) expect(step, `${segments} segments, step ${i}`).toBeGreaterThan(0);
      }
    }
  });

  it('throws an Error that names a number of segments that is not a whole number of 2 or more', () => {
    expect(() => archPoints(1.3, 1)).toThrowError('1');
    expect(() => archPoints(1.3, 2.5)).toThrowError('2.5');
    expect(() => archPoints(1.3, Number.NaN)).toThrowError('NaN');
  });

  it('the arches are at z +1.3 and -1.3, between the rear and the front of the outline and apart from each other', () => {
    expect(ARCH_CENTRE_Z_M).toBe(1.3);
    const front = archPoints(ARCH_CENTRE_Z_M, 16);
    const rear = archPoints(-ARCH_CENTRE_Z_M, 16);
    const frontMin = Math.min(...front.map((p) => p.z));
    const frontMax = Math.max(...front.map((p) => p.z));
    const rearMin = Math.min(...rear.map((p) => p.z));
    const rearMax = Math.max(...rear.map((p) => p.z));
    expect(frontMax).toBeLessThan(2.09); // the front end of the bottom edge
    expect(rearMin).toBeGreaterThan(-2.12); // the rear end of the bottom edge
    expect(rearMax).toBeLessThan(frontMin);
  });

  it('every arch point is inside the original outline and at least 0.1 m below the top edge at its z', () => {
    for (const centre of [1.3, -1.3]) {
      for (const point of archPoints(centre, 32)) {
        expect(point.y).toBeGreaterThanOrEqual(0.27 - 1e-9);
        if (point.y > 0.27 + 1e-6) expect(pointInPolygon(point, BODY_OUTLINE), `(${point.z}, ${point.y})`).toBe(true);
        expect(outlineYAt(point.z) - point.y, `top edge at z ${point.z}`).toBeGreaterThanOrEqual(0.1);
      }
    }
  });
});

describe('the scale functions', () => {
  it('smoothstep: 0 below the first edge, 1 above the second, 0.5 half way', () => {
    expect(smoothstep(1.0, 1.3, 2.15)).toBe(0);
    expect(smoothstep(1.3, 1.3, 2.15)).toBe(0);
    expect(smoothstep(1.725, 1.3, 2.15)).toBeCloseTo(0.5, 12);
    expect(smoothstep(2.15, 1.3, 2.15)).toBe(1);
    expect(smoothstep(2.2, 1.3, 2.15)).toBe(1);
  });

  it('smoothstep throws for equal edges, naming them', () => {
    expect(() => smoothstep(1, 2, 2)).toThrowError('2');
  });

  it('clamp01 holds a number in 0 to 1', () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(0.25)).toBe(0.25);
    expect(clamp01(7)).toBe(1);
  });

  it('the body narrows toward both ends: 1 at |z| 1.3, 0.955 half way, 0.91 at |z| 2.15', () => {
    expect(bodyHalfWidthScale(0)).toBe(1);
    expect(bodyHalfWidthScale(1.3)).toBe(1);
    expect(bodyHalfWidthScale(1.725)).toBeCloseTo(0.955, 12);
    expect(bodyHalfWidthScale(2.15)).toBeCloseTo(0.91, 12);
    expect(bodyHalfWidthScale(-2.15)).toBeCloseTo(0.91, 12);
  });

  it('the cabin narrows upward: 1 at y 0.89, 0.9 at y 1.14, 0.8 at y 1.39 and no further above', () => {
    expect(cabinWidthScale(0.89)).toBe(1);
    expect(cabinWidthScale(0.5)).toBe(1);
    expect(cabinWidthScale(1.14)).toBeCloseTo(0.9, 12);
    expect(cabinWidthScale(1.39)).toBeCloseTo(0.8, 12);
    expect(cabinWidthScale(2)).toBeCloseTo(0.8, 12);
  });
});

describe('outlineYAt: the height of the top edge of the body', () => {
  it('values worked out by hand along the top edge', () => {
    expect(outlineYAt(-2.15)).toBeCloseTo(0.74, 12); // the rear top corner
    expect(outlineYAt(-2.115)).toBeCloseTo(0.82, 12); // half way up the rear slope (0.74 to 0.90 over 0.07)
    expect(outlineYAt(-2.08)).toBeCloseTo(0.9, 12);
    expect(outlineYAt(-1.0)).toBeCloseTo(0.92, 12);
    expect(outlineYAt(0)).toBeCloseTo(0.92, 12);
    expect(outlineYAt(0.9)).toBeCloseTo(0.92, 12);
    expect(outlineYAt(1.2)).toBeCloseTo(0.9, 12); // 0.92 - 0.04 x 0.3 / 0.6
    expect(outlineYAt(1.5)).toBeCloseTo(0.88, 12);
    expect(outlineYAt(1.74)).toBeCloseTo(0.83, 12); // 0.88 - 0.10 x 0.24 / 0.48
    expect(outlineYAt(2.14)).toBeCloseTo(0.64, 12); // the front top corner
  });

  it('outlineSlopeAt is the slope of the segment: 0 on the roof line, -0.0667 on the hood, -0.2083 on the nose', () => {
    expect(outlineSlopeAt(0)).toBeCloseTo(0, 12);
    expect(outlineSlopeAt(1.2)).toBeCloseTo(-0.04 / 0.6, 9);
    expect(outlineSlopeAt(1.74)).toBeCloseTo(-0.1 / 0.48, 9);
    expect(outlineSlopeAt(-2.115)).toBeCloseTo(0.16 / 0.07, 9);
  });

  it('throws an Error that names a z outside the top edge (-2.15 to 2.14) or not a number', () => {
    expect(() => outlineYAt(2.15)).toThrowError('2.15');
    expect(() => outlineYAt(-2.2)).toThrowError('-2.2');
    expect(() => outlineYAt(Number.NaN)).toThrowError('NaN');
    expect(() => outlineSlopeAt(3)).toThrowError('3');
  });
});

describe('outlineSegmentFrame: the direction along a segment and its outward normal (task 36.4.9c)', () => {
  // The body outline is clockwise (z right, y up), so the outside is on the left of the direction of travel.
  it.each([
    // [segment, dz, dy, nz, ny]: segment 4 is the roof line, 1 the tail going up, 10 the bottom going back, 6 the nose.
    [4, 1, 0, 0, 1],
    [1, 0, 1, -1, 0],
    [10, -1, 0, 0, -1],
    [6, 0.48 / Math.hypot(0.48, 0.1), -0.1 / Math.hypot(0.48, 0.1), 0.1 / Math.hypot(0.48, 0.1), 0.48 / Math.hypot(0.48, 0.1)],
  ])('segment %i', (segment, dz, dy, nz, ny) => {
    const frame = outlineSegmentFrame(segment);
    expect(frame.dz).toBeCloseTo(dz, 12);
    expect(frame.dy).toBeCloseTo(dy, 12);
    expect(frame.nz).toBeCloseTo(nz, 12);
    expect(frame.ny).toBeCloseTo(ny, 12);
  });

  it('the nose segment is (0.97898, -0.20395) with the normal (0.20395, 0.97898), worked out by hand', () => {
    const frame = outlineSegmentFrame(6);
    expect(frame.dz).toBeCloseTo(0.97898, 4);
    expect(frame.dy).toBeCloseTo(-0.20395, 4);
    expect(frame.nz).toBeCloseTo(0.20395, 4);
    expect(frame.ny).toBeCloseTo(0.97898, 4);
  });

  it('throws an Error that names a segment that does not exist', () => {
    expect(() => outlineSegmentFrame(11)).toThrowError('11');
    expect(() => outlineSegmentFrame(-1)).toThrowError('-1');
  });
});

describe('the small parts (sizes from the brief; the rest chosen and fitted here)', () => {
  it('the under-body block is 1.1 wide and 0.26 high from z -1.8 to 1.85', () => {
    expect(UNDER_BODY.width).toBe(1.1);
    expect(UNDER_BODY.yMax - UNDER_BODY.yMin).toBeCloseTo(0.26, 12);
    expect(UNDER_BODY.zMin).toBe(-1.8);
    expect(UNDER_BODY.zMax).toBe(1.85);
  });

  it('there are door bars at z 0.6 and -0.4, and none is over a wheel arch', () => {
    expect([...DOOR_BARS.zs].sort((a, b) => a - b)).toEqual([-0.4, 0.6]);
    // The arches cover |z| 0.886 to 1.714 (1.3 +- 0.41413).
    for (const z of DOOR_BARS.zs) {
      const lowest = Math.abs(z) - DOOR_BARS.depth / 2;
      const highest = Math.abs(z) + DOOR_BARS.depth / 2;
      expect(highest < 0.886 || lowest > 1.714, `a bar at z ${z} is over an arch`).toBe(true);
    }
  });

  it('there are two mirrors, one on each side, with a positive size', () => {
    expect(MIRRORS.length).toBe(2);
    expect(MIRRORS.map((m) => Math.sign(m.x)).sort()).toEqual([-1, 1]);
    for (const m of MIRRORS) {
      expect(m.sizeX).toBeGreaterThan(0);
      expect(m.sizeY).toBeGreaterThan(0);
      expect(m.sizeZ).toBeGreaterThan(0);
    }
  });

  it('the spoiler lip is 1.25 x 0.05 x 0.14 with its top below y 1.4 (catches a lip raised to 1.41)', () => {
    expect(SPOILER_LIP.width).toBe(1.25);
    expect(SPOILER_LIP.height).toBe(0.05);
    expect(SPOILER_LIP.depth).toBe(0.14);
    expect(SPOILER_LIP.centreY + SPOILER_LIP.height / 2).toBeLessThan(1.4);
  });

  it('the rear lower trim is behind the body, inside the box', () => {
    expect(REAR_TRIM.zMin).toBeGreaterThanOrEqual(-2.2);
    expect(REAR_TRIM.zMin).toBeLessThan(REAR_TRIM.zMax);
  });

  it('the grille is 1.0 wide and 0.17 high', () => {
    expect(GRILLE_WIDTH_M).toBe(1.0);
    const grille = PLATES.find((p) => p.name === 'grille');
    expect(grille?.width).toBe(1.0);
    expect(grille?.height).toBe(0.17);
  });
});

describe('the wheels', () => {
  it('radius 0.34, width 0.22, centres at x +-0.76 and z +-1.3, y 0.34 (so the tyre touches the ground)', () => {
    expect(WHEELS.radius).toBe(0.34);
    expect(WHEELS.width).toBe(0.22);
    expect(WHEELS.centreX).toBe(0.76);
    expect(WHEELS.centreZ).toBe(1.3);
    expect(WHEELS.centreY).toBe(0.34);
    expect(WHEELS.centreY - WHEELS.radius).toBeCloseTo(0, 12);
  });

  it('the rim disc is 0.25, the hub 0.05, with five spokes', () => {
    expect(WHEELS.rimRadius).toBe(0.25);
    expect(WHEELS.hubRadius).toBe(0.05);
    expect(WHEELS.spokes).toBe(5);
  });

  it('the outer face of the rim is at x 0.88, inside 0.9 (catches a wheel moved to x 0.80)', () => {
    expect(WHEELS.centreX + WHEELS.width / 2 + WHEELS.rimProud).toBeCloseTo(0.88, 12);
    expect(WHEELS.centreX + WHEELS.width / 2 + WHEELS.rimProud).toBeLessThanOrEqual(0.9);
  });
});

describe('the lights and the grille lie on the body surface', () => {
  const lights = PLATES.filter((p) => p.name === 'headlight' || p.name === 'fog-light' || p.name === 'tail-light');

  it('the brief gives three kinds of light: headlights, fog lights and tail lights', () => {
    expect(lights.map((l) => l.name)).toEqual(['headlight', 'fog-light', 'tail-light']);
  });

  it('sizes and positions from the brief', () => {
    const [head, fog, tail] = lights;
    expect([head?.width, head?.height, head?.centreX]).toEqual([0.4, 0.06, 0.5]);
    expect([fog?.width, fog?.height, fog?.centreX]).toEqual([0.14, 0.07, 0.58]);
    expect([tail?.width, tail?.height, tail?.centreX]).toEqual([0.4, 0.1, 0.48]);
    expect(head?.turnBackRad).toBe(0.13); // the outer end turned back about 0.13 rad
    expect(head?.mirrored && fog?.mirrored && tail?.mirrored).toBe(true);
  });

  // The real surface of the body is the outline moved out by the bevel, 0.015 (the side walls of the extruded body). The
  // first version measured from the plain outline and so buried every plate by 12 mm; the reference is now the bevelled
  // surface, the outline offset by 0.015 with mitred corners (outlineOffsetCorners).
  const surface = outlineOffsetCorners(BODY_OUTLINE, 0.015);

  it('every plate centre is within 12 mm of the real (bevelled) surface, below it (catches a plate in the air)', () => {
    for (const plate of PLATES) {
      const centre = plateCentre(plate);
      expect(distanceToPolygon(centre, surface), plate.name).toBeLessThanOrEqual(0.012 + 1e-9);
      expect(distanceToPolygon(centre, surface), plate.name).toBeGreaterThan(0.011);
      expect(pointInPolygon(centre, surface), `${plate.name} is below the surface`).toBe(true);
    }
  });

  it('the outer face of every plate is 3 mm outside the bevelled surface (a 30 mm plate, centre 12 mm below it)', () => {
    for (const plate of PLATES) {
      const centre = plateCentre(plate);
      const edge = outlineSegmentFrame(plate.segment);
      // Distance of the centre below the bevelled surface, measured along the normal: the outline normal times the
      // distance from the outline line to the centre, less the 0.015 bevel.
      const a = BODY_OUTLINE[plate.segment] as Point2;
      const fromOutline = (centre.z - a.z) * edge.nz + (centre.y - a.y) * edge.ny; // positive: outside the plain outline
      expect(fromOutline, plate.name).toBeCloseTo(0.015 - 0.012, 9);
      expect(fromOutline + 0.03 / 2 - 0.015, plate.name).toBeCloseTo(0.003, 9); // outer face above the bevelled surface
    }
  });

  it('every plate stays on its own segment, with its turned end included, so it does not hang past a corner', () => {
    for (const plate of PLATES) {
      // The plate turned by a: its extent along the segment is height / 2 x cos(a) + width / 2 x sin(a).
      const reach =
        (plate.height / 2) * Math.cos(plate.turnBackRad) + (plate.width / 2) * Math.sin(plate.turnBackRad);
      const halfSpan = reach / outlineSegmentLength(plate.segment);
      expect(plate.t - halfSpan, plate.name).toBeGreaterThanOrEqual(0);
      expect(plate.t + halfSpan, plate.name).toBeLessThanOrEqual(1);
    }
  });

  it('plateCentre, worked out by hand: headlight (1.884612, 0.802937), fog light (2.148997, 0.508136), tail light (-2.153, 0.604)', () => {
    // Each is the point on the outline moved 0.003 (the 0.015 bevel less the 0.012 sink) along the outward normal.
    const [head, fog, tail] = PLATES.filter((p) => p.name === 'headlight' || p.name === 'fog-light' || p.name === 'tail-light');
    const h = plateCentre(head as (typeof PLATES)[number]);
    expect(h.z).toBeCloseTo(1.884612, 5);
    expect(h.y).toBeCloseTo(0.802937, 5);
    const f = plateCentre(fog as (typeof PLATES)[number]);
    expect(f.z).toBeCloseTo(2.148997, 5);
    expect(f.y).toBeCloseTo(0.508136, 5);
    const t = plateCentre(tail as (typeof PLATES)[number]);
    expect(t.z).toBeCloseTo(-2.153, 9);
    expect(t.y).toBeCloseTo(0.604, 9);
  });

  it('plateAxes: three unit axes at right angles; the headlight turns its outer end back IN the surface plane', () => {
    const head = PLATES.find((p) => p.name === 'headlight');
    if (head === undefined) throw new Error('no headlight');
    const dotp = (u: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }): number =>
      u.x * v.x + u.y * v.y + u.z * v.z;
    for (const side of [1, -1] as const) {
      const axes = plateAxes(head, side);
      expect(dotp(axes.across, axes.across)).toBeCloseTo(1, 12);
      expect(dotp(axes.along, axes.along)).toBeCloseTo(1, 12);
      expect(dotp(axes.normal, axes.normal)).toBeCloseTo(1, 12);
      expect(dotp(axes.across, axes.along)).toBeCloseTo(0, 12);
      expect(dotp(axes.across, axes.normal)).toBeCloseTo(0, 12); // still in the surface plane
      expect(dotp(axes.along, axes.normal)).toBeCloseTo(0, 12);
    }
    // The nose direction is d = (dz 0.978983, dy -0.203954); a = 0.13 rad: cos 0.991562, sin 0.129634.
    const right = plateAxes(head, 1);
    expect(right.across.x).toBeCloseTo(0.991562, 5);
    expect(right.across.z).toBeCloseTo(-0.129634 * 0.978983, 5); // the outer end (+x) goes back (-z)
    expect(right.across.y).toBeCloseTo(0.129634 * 0.203954, 5);
    const left = plateAxes(head, -1);
    expect(left.across.x).toBeCloseTo(0.991562, 5);
    expect(left.across.z).toBeCloseTo(0.129634 * 0.978983, 5); // the outer end of the left plate is -x: it goes back too
    // A plate with no turn has across = (1, 0, 0) and along = the segment direction.
    const tail = PLATES.find((p) => p.name === 'tail-light');
    if (tail === undefined) throw new Error('no tail light');
    const flat = plateAxes(tail, 1);
    expect(flat.across.x).toBeCloseTo(1, 12);
    expect(flat.across.y).toBeCloseTo(0, 12);
    expect(flat.across.z).toBeCloseTo(0, 12);
    expect(flat.along.y).toBeCloseTo(1, 12); // the tail segment runs straight up
    expect(flat.normal.z).toBeCloseTo(-1, 12); // out of the tail is -z
  });

  it('a headlight sits on the sloping nose: its centre is within 0.02 m of the top edge at its z (catches 0.1 m lower)', () => {
    const head = lights[0];
    if (head === undefined) throw new Error('no headlight');
    const centre = plateCentre(head);
    expect(Math.abs(centre.y - outlineYAt(centre.z))).toBeLessThan(0.02);
    expect(centre.z).toBeGreaterThan(1.5); // on the nose, in front of the hood
  });

  it('the fog lights are on the bumper face (z above 2.1) and the tail lights on the tail (z below -2.1)', () => {
    expect(plateCentre(lights[1] as (typeof lights)[number]).z).toBeGreaterThan(2.1);
    expect(plateCentre(lights[2] as (typeof lights)[number]).z).toBeLessThan(-2.1);
  });

  it('a plate rotated about the vertical axis still keeps x inside the body (outer end of a headlight 0.5 + 0.2)', () => {
    const e = carExtents();
    expect(e.maxX).toBeLessThanOrEqual(0.9);
  });
});

describe('the colours', () => {
  it('the body colour is #ff8a4d and the other car colours are those of the brief', () => {
    expect(CAR_COLOURS).toEqual({
      body: '#ff8a4d',
      roof: '#232733',
      window: '#1b2434',
      tyre: '#15171d',
      sideWall: '#232731',
      rimDisc: '#20232c',
      spoke: '#d5d9e2',
      headlight: '#eaf7ff',
      fogLight: '#ffd9a8',
      tailLight: '#ff4b4b',
      trim: '#15171d',
      shadowTint: '#1b2136',
      warmWhite: '#fff1dc',
    });
  });

  // Source line it should catch: set ROAD back to mixHex(VIEW_BACKGROUND, TEXT, 0.1) (the ratio rises to 5.35), or
  // darken or lighten the body colour SPARK_BODY (the ratio leaves 2.9 to 3.0).
  it('the body colour reaches 2.96 against the road (restyle-brief note of task 59; the body colour itself is not darkened)', () => {
    expect(contrastRatio(CAR_COLOURS.body, ROAD)).toBeGreaterThan(2.9);
    expect(contrastRatio(CAR_COLOURS.body, ROAD)).toBeLessThan(3.0);
  });

  it('car-profile.ts writes no colour of its own and imports no Three.js', () => {
    const source = viewSource('car-profile.ts');
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}/);
    expect(source).not.toMatch(/0x[0-9a-fA-F]{6}/);
    expect(source).not.toMatch(/from\s+'three'/);
    expect(source).toContain("from './palette.js'");
  });

  it('the Spark body colour is written once, in palette.ts, and nowhere else in the views', () => {
    const matches = (text: string): number => (text.match(/#ff8a4d/gi) ?? []).length;
    expect(matches(viewSource('palette.ts'))).toBe(1);
    for (const [path, text] of Object.entries(viewFiles)) {
      const name = path.split('/').pop() ?? path;
      if (name !== 'palette.ts') expect(matches(text), `${name} writes the body colour`).toBe(0);
    }
  });
});
