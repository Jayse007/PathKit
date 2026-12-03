/// <reference types="vite/client" />
// The Spark car's mesh data (task 36.4.9c: design R10, restyle-brief.md section 7, Requirements 3.1, 3.19, 3.20).
// car-mesh.ts turns the shape data of car-profile.ts and the shading of car-shading.ts into triangles with one colour per
// vertex. It needs no WebGL and no page: it builds plain number arrays (it uses Three.js only to extrude the two outlines,
// and that works in Node), so this test file builds the whole car and measures it. Every expected value is worked out by hand.
//
// Hand-worked values used below:
//   - a box 2 x 2 x 3 has surface area 2 (4 + 6 + 6) = 32 and volume 12; a box 2 x 1 x 0.5 has area 7 and volume 1;
//   - a regular octagon with circumradius 0.5 has area (8 / 2) x 0.25 x sin 45 degrees = 0.707107, so a cylinder of length 2
//     has volume 1.414214, side area 8 x (2 x 0.5 x sin 22.5 degrees) x 2 = 6.122935 and two caps of 0.707107, in all 7.537148;
//   - a tyre: a regular 24-gon of circumradius 0.34 has area 12 x 0.1156 x sin 15 degrees = 0.359029, times its width 0.22 is
//     0.078986, and four tyres 0.315945;
//   - a hub: a regular 12-gon of circumradius 0.05 has area 6 x 0.0025 x sin 30 degrees x 2 = 0.0075, times its length 0.005
//     is 0.0000375, and four hubs 0.00015;
//   - triangle counts: a box has 12; a cylinder of n segments has 4 n.
//
// Source lines these tests should catch: flip the winding of a part (its volume turns negative), shade a light (its colour
// is no longer flat), put a wheel at x 0.80 or a part outside the car box, add a scene light, or leave the old boxes car.
import { describe, expect, it } from 'vitest';
import { carExtents, CAR_COLOURS, PLATES, plateAxes, plateCentre } from '../../src/view/car-profile.js';
import { srgbToLinear } from '../../src/view/car-shading.js';
import {
  WHEEL_PLACEMENTS,
  boxTriangles,
  buildSparkCarData,
  buildSparkWheelData,
  cylinderAlongXTriangles,
  orientedBoxTriangles,
  rotateY,
  signedVolume,
  surfaceArea,
} from '../../src/view/car-mesh.js';
import type { CarMeshData, CarPart } from '../../src/view/car-mesh.js';

const viewFiles = import.meta.glob('../../src/view/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const viewSource = (file: string): string => {
  const found = Object.entries(viewFiles).find(([path]) => (path.split('/').pop() ?? path) === file);
  if (found === undefined) throw new Error(`no view file ${file}`);
  return found[1];
};

interface V {
  x: number;
  y: number;
  z: number;
}
const subV = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const crossV = (a: V, b: V): V => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dotV = (a: V, b: V): number => a.x * b.x + a.y * b.y + a.z * b.z;

/**
 * The distance along the ray (origin, unit direction) to the nearest triangle among `count` triangles from `first` that it
 * crosses in front of the origin (Moller-Trumbore, both faces), or null when it crosses none.
 */
const rayHitDistance = (origin: V, direction: V, positions: ArrayLike<number>, first: number, count: number): number | null => {
  let best: number | null = null;
  for (let t = first; t < first + count; t++) {
    const i = t * 9;
    const v0: V = { x: positions[i] as number, y: positions[i + 1] as number, z: positions[i + 2] as number };
    const e1 = subV({ x: positions[i + 3] as number, y: positions[i + 4] as number, z: positions[i + 5] as number }, v0);
    const e2 = subV({ x: positions[i + 6] as number, y: positions[i + 7] as number, z: positions[i + 8] as number }, v0);
    const p = crossV(direction, e2);
    const det = dotV(e1, p);
    if (Math.abs(det) < 1e-14) continue;
    const s = subV(origin, v0);
    const u = dotV(s, p) / det;
    if (u < 0 || u > 1) continue;
    const q = crossV(s, e1);
    const v = dotV(direction, q) / det;
    if (v < 0 || u + v > 1) continue;
    const distance = dotV(e2, q) / det;
    if (distance > 1e-9 && (best === null || distance < best)) best = distance;
  }
  return best;
};

const bounds = (numbers: ArrayLike<number>): { min: number[]; max: number[] } => {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < numbers.length; i++) {
    const axis = i % 3;
    min[axis] = Math.min(min[axis] as number, numbers[i] as number);
    max[axis] = Math.max(max[axis] as number, numbers[i] as number);
  }
  return { min, max };
};

describe('rotateY', () => {
  it('a quarter turn takes +x to -z and +z to +x, and keeps y', () => {
    const a = rotateY({ x: 1, y: 0, z: 0 }, Math.PI / 2);
    expect(a.x).toBeCloseTo(0, 12);
    expect(a.y).toBe(0);
    expect(a.z).toBeCloseTo(-1, 12);
    const b = rotateY({ x: 0, y: 3, z: 1 }, Math.PI / 2);
    expect(b.x).toBeCloseTo(1, 12);
    expect(b.y).toBe(3);
    expect(b.z).toBeCloseTo(0, 12);
  });

  it('no turn changes nothing, and any turn keeps the length', () => {
    expect(rotateY({ x: 1, y: 2, z: 3 }, 0)).toEqual({ x: 1, y: 2, z: 3 });
    const r = rotateY({ x: 1, y: 2, z: 3 }, 0.13);
    expect(Math.hypot(r.x, r.z)).toBeCloseTo(Math.hypot(1, 3), 12);
  });
});

describe('boxTriangles', () => {
  const box = boxTriangles(-1, 1, 0, 2, -1.5, 1.5); // 2 x 2 x 3

  it('is twelve triangles (108 numbers)', () => {
    expect(box.length).toBe(108);
  });

  it('fills the box exactly', () => {
    const b = bounds(box);
    expect(b.min).toEqual([-1, 0, -1.5]);
    expect(b.max).toEqual([1, 2, 1.5]);
  });

  it('has the area 32 and the volume 12 (a positive volume means every triangle faces outward)', () => {
    expect(surfaceArea(box, 0, 12)).toBeCloseTo(32, 9);
    expect(signedVolume(box, 0, 12)).toBeCloseTo(12, 9);
  });
});

describe('orientedBoxTriangles', () => {
  it('a box 2 x 1 x 0.5 turned a quarter about y has the same area and volume and swapped x and z extents', () => {
    const ax = rotateY({ x: 1, y: 0, z: 0 }, Math.PI / 2); // (0, 0, -1)
    const ay = { x: 0, y: 1, z: 0 };
    const az = rotateY({ x: 0, y: 0, z: 1 }, Math.PI / 2); // (1, 0, 0)
    const tris = orientedBoxTriangles({ x: 1, y: 2, z: 3 }, ax, ay, az, 1, 0.5, 0.25);
    expect(tris.length).toBe(108);
    expect(surfaceArea(tris, 0, 12)).toBeCloseTo(7, 9);
    expect(signedVolume(tris, 0, 12)).toBeCloseTo(1, 9);
    const b = bounds(tris);
    expect(b.min[0]).toBeCloseTo(0.75, 9);
    expect(b.max[0]).toBeCloseTo(1.25, 9);
    expect(b.min[1]).toBeCloseTo(1.5, 9);
    expect(b.max[1]).toBeCloseTo(2.5, 9);
    expect(b.min[2]).toBeCloseTo(2, 9);
    expect(b.max[2]).toBeCloseTo(4, 9);
  });

  it('axes that form a left-handed set still give outward triangles (positive volume)', () => {
    const tris = orientedBoxTriangles({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, 1, 1, 1);
    expect(signedVolume(tris, 0, 12)).toBeCloseTo(8, 9);
  });
});

describe('cylinderAlongXTriangles', () => {
  // Eight segments, radius 0.5, from x 0 to x 2, centre y 1 and z 3.
  const cylinder = cylinderAlongXTriangles(0, 2, 1, 3, 0.5, 8);

  it('has 4 x 8 = 32 triangles (two for each side quad, one for each cap segment)', () => {
    expect(cylinder.length).toBe(32 * 9);
  });

  it('spans x 0 to 2 and the circle of radius 0.5 around (y 1, z 3)', () => {
    const b = bounds(cylinder);
    expect(b.min[0]).toBeCloseTo(0, 12);
    expect(b.max[0]).toBeCloseTo(2, 12);
    expect(b.min[1]).toBeCloseTo(0.5, 12);
    expect(b.max[1]).toBeCloseTo(1.5, 12);
    expect(b.min[2]).toBeCloseTo(2.5, 12);
    expect(b.max[2]).toBeCloseTo(3.5, 12);
  });

  it('has the volume 1.414214 and the area 7.537148 of an octagonal prism (positive volume: outward)', () => {
    expect(signedVolume(cylinder, 0, 32)).toBeCloseTo(1.414214, 5);
    expect(surfaceArea(cylinder, 0, 32)).toBeCloseTo(7.537148, 4);
  });

  it('throws an Error that names fewer than 3 segments', () => {
    expect(() => cylinderAlongXTriangles(0, 1, 0, 0, 1, 2)).toThrowError('2');
  });
});

describe('the whole car', () => {
  // The car is the body (one mesh) and four wheels (two geometries, each built around its own axle and placed four times).
  const car: CarMeshData = buildSparkCarData();
  const rightWheel: CarMeshData = buildSparkWheelData(1);
  const leftWheel: CarMeshData = buildSparkWheelData(-1);
  const partNamed = (name: string): CarPart => {
    const found = car.parts.find((p) => p.name === name);
    if (found === undefined) throw new Error(`no part ${name}`);
    return found;
  };
  /** Every vertex of the whole car in the car's frame: the body, and the four wheels moved to their places. */
  const wholeCarPositions = (): number[] => {
    const all: number[] = Array.from(car.positions);
    for (const place of WHEEL_PLACEMENTS) {
      const data = place.side > 0 ? rightWheel : leftWheel;
      for (let i = 0; i < data.positions.length; i += 3) {
        all.push((data.positions[i] as number) + place.x, (data.positions[i + 1] as number) + place.y, (data.positions[i + 2] as number) + place.z);
      }
    }
    return all;
  };

  it('has as many colours as positions, three numbers for each of three vertices of each triangle', () => {
    expect(car.positions.length).toBe(car.colours.length);
    expect(car.positions.length % 9).toBe(0);
    expect(car.triangleCount).toBe(car.positions.length / 9);
    expect(car.positions).toBeInstanceOf(Float32Array);
    expect(car.colours).toBeInstanceOf(Float32Array);
  });

  it('every number is finite and every colour channel is between 0 and 1', () => {
    // A plain loop and one check at the end: an expect() for each of about 30 000 numbers is slow enough to time out.
    let allFinite = true;
    for (let i = 0; i < car.positions.length; i++) if (!Number.isFinite(car.positions[i])) allFinite = false;
    expect(allFinite).toBe(true);
    let lowest = Infinity;
    let highest = -Infinity;
    for (let i = 0; i < car.colours.length; i++) {
      const value = car.colours[i] as number;
      lowest = Math.min(lowest, value);
      highest = Math.max(highest, value);
    }
    expect(lowest).toBeGreaterThanOrEqual(0);
    expect(highest).toBeLessThanOrEqual(1);
  });

  it('the parts follow each other without a gap and cover every triangle', () => {
    let next = 0;
    for (const part of car.parts) {
      expect(part.firstTriangle, part.name).toBe(next);
      expect(part.triangleCount, part.name).toBeGreaterThan(0);
      next += part.triangleCount;
    }
    expect(next).toBe(car.triangleCount);
  });

  it('the body mesh parts are these, in this order (the wheels are not in it: they turn)', () => {
    expect(car.parts.map((p) => p.name)).toEqual([
      'body', 'cabin', 'under-body', 'door-bars', 'mirrors', 'spoiler', 'rear-trim',
      'headlights', 'fog-lights', 'tail-lights', 'grille', 'hood-line',
    ]);
  });

  it('the small parts have the triangle counts of their boxes', () => {
    const counts: Array<[string, number]> = [
      ['under-body', 12], // one box
      ['door-bars', 48], // two bars on each of two sides
      ['mirrors', 24],
      ['spoiler', 12],
      ['rear-trim', 12],
      ['headlights', 24], // two plates
      ['fog-lights', 24],
      ['tail-lights', 24],
      ['grille', 12],
      ['hood-line', 12],
    ];
    for (const [name, count] of counts) expect(partNamed(name).triangleCount, name).toBe(count);
  });

  it('the body and the cabin are made of many triangles', () => {
    expect(partNamed('body').triangleCount).toBeGreaterThan(100);
    expect(partNamed('cabin').triangleCount).toBeGreaterThan(20);
  });

  it('fits the car box: |x| <= 0.9, y from 0 to 1.4, |z| <= 2.2 (Requirement 3.19), with the wheels at their places', () => {
    const b = bounds(wholeCarPositions());
    expect(Math.max(Math.abs(b.min[0] as number), Math.abs(b.max[0] as number))).toBeLessThanOrEqual(0.9);
    expect(b.min[1]).toBeGreaterThanOrEqual(-1e-6);
    expect(b.max[1]).toBeLessThanOrEqual(1.4);
    expect(Math.max(Math.abs(b.min[2] as number), Math.abs(b.max[2] as number))).toBeLessThanOrEqual(2.2);
  });

  it('stays inside the extents that car-profile.ts adds up from the data (so the data and the mesh agree)', () => {
    const e = carExtents();
    const b = bounds(wholeCarPositions());
    const slack = 1e-5; // float32
    expect(b.min[0]).toBeGreaterThanOrEqual(e.minX - slack);
    expect(b.max[0]).toBeLessThanOrEqual(e.maxX + slack);
    expect(b.min[1]).toBeGreaterThanOrEqual(e.minY - slack);
    expect(b.max[1]).toBeLessThanOrEqual(e.maxY + slack);
    expect(b.min[2]).toBeGreaterThanOrEqual(e.minZ - slack);
    expect(b.max[2]).toBeLessThanOrEqual(e.maxZ + slack);
  });

  it('the roof is at y 1.395 (the cabin top 1.38 and the 0.015 edge), the tyres touch the ground, and the car is symmetric in x', () => {
    const b = bounds(wholeCarPositions());
    expect(b.max[1]).toBeCloseTo(1.395, 3);
    expect(b.min[1]).toBeCloseTo(0, 5);
    expect(b.min[0]).toBeCloseTo(-(b.max[0] as number), 5);
  });

  it('every part is a closed solid with outward triangles: its signed volume is positive', () => {
    for (const part of car.parts) {
      expect(signedVolume(car.positions, part.firstTriangle, part.triangleCount), part.name).toBeGreaterThan(0);
    }
  });

  it('the volumes of the body parts: body between 3 and 4.5, cabin between 1.2 and 2.6', () => {
    const volume = (name: string): number => {
      const part = partNamed(name);
      return signedVolume(car.positions, part.firstTriangle, part.triangleCount);
    };
    expect(volume('body')).toBeGreaterThan(3);
    expect(volume('body')).toBeLessThan(4.5);
    expect(volume('cabin')).toBeGreaterThan(1.2);
    expect(volume('cabin')).toBeLessThan(2.6);
  });

  it('the lights are flat: every triangle of a light has exactly the colour of that light, and a car part is not flat', () => {
    const lights: Array<[string, string]> = [
      ['headlights', CAR_COLOURS.headlight],
      ['fog-lights', CAR_COLOURS.fogLight],
      ['tail-lights', CAR_COLOURS.tailLight],
    ];
    for (const [name, hex] of lights) {
      const part = partNamed(name);
      const linear = srgbToLinear(hex);
      for (let t = part.firstTriangle; t < part.firstTriangle + part.triangleCount; t++) {
        for (let v = 0; v < 3; v++) {
          const at = t * 9 + v * 3;
          expect(car.colours[at], `${name} r`).toBe(Math.fround(linear.r));
          expect(car.colours[at + 1], `${name} g`).toBe(Math.fround(linear.g));
          expect(car.colours[at + 2], `${name} b`).toBe(Math.fround(linear.b));
        }
      }
    }
  });

  it('the body is shaded: its lightest triangle is brighter than its darkest by more than 0.1 (luminance)', () => {
    const body = partNamed('body');
    let lightest = -Infinity;
    let darkest = Infinity;
    for (let t = body.firstTriangle; t < body.firstTriangle + body.triangleCount; t++) {
      const at = t * 9;
      const luminance = 0.2126 * (car.colours[at] as number) + 0.7152 * (car.colours[at + 1] as number) + 0.0722 * (car.colours[at + 2] as number);
      lightest = Math.max(lightest, luminance);
      darkest = Math.min(darkest, luminance);
    }
    expect(lightest - darkest).toBeGreaterThan(0.1);
  });

  // Measured from the BUILT data, not from the profile: a ray is sent along the plate's outward normal from 0.1 m below each
  // outer corner of every plate, and the first triangle of the built body that it crosses is the real surface (the extruded,
  // bevelled body, 0.015 outside the outline). The outer face must be 2 to 6 mm outside it (3 mm by design: the plate is 30 mm
  // thick and its centre is 12 mm below the surface). The first version buried every plate by 12 mm, because it measured from
  // the plain outline, and nothing showed.
  it('every outer corner of every light, the grille and the hood line is 2 to 6 mm outside the built body surface', () => {
    const body = partNamed('body');
    const pairs: Array<[string, string]> = [
      ['headlights', 'headlight'],
      ['fog-lights', 'fog-light'],
      ['tail-lights', 'tail-light'],
      ['grille', 'grille'],
      ['hood-line', 'hood-line'],
    ];
    let measured = 0;
    for (const [partName, plateName] of pairs) {
      let triangle = partNamed(partName).firstTriangle;
      for (const plate of PLATES.filter((p) => p.name === plateName)) {
        const sides: Array<1 | -1> = plate.mirrored ? [1, -1] : [1];
        for (const side of sides) {
          const normal = plateAxes(plate, side).normal;
          const centre = plateCentre(plate);
          for (let v = 0; v < 36; v++) {
            const at = triangle * 9 + v * 3;
            const vertex: V = { x: car.positions[at] as number, y: car.positions[at + 1] as number, z: car.positions[at + 2] as number };
            const above = (vertex.x - side * plate.centreX) * normal.x + (vertex.y - centre.y) * normal.y + (vertex.z - centre.z) * normal.z;
            if (above < 0) continue; // an inner corner
            const origin: V = { x: vertex.x - 0.1 * normal.x, y: vertex.y - 0.1 * normal.y, z: vertex.z - 0.1 * normal.z };
            const hit = rayHitDistance(origin, normal, car.positions, body.firstTriangle, body.triangleCount);
            expect(hit, `${plateName} on side ${side}: the ray from inside found no surface`).not.toBeNull();
            const proud = 0.1 - (hit as number);
            expect(proud, `${plateName} on side ${side}`).toBeGreaterThanOrEqual(0.002);
            expect(proud, `${plateName} on side ${side}`).toBeLessThanOrEqual(0.006);
            measured++;
          }
          triangle += 12;
        }
      }
    }
    expect(measured).toBeGreaterThan(50); // 8 plates, each with 4 outer corners met several times in its triangles
  });

  it('building the car twice gives the same numbers, the wheels too', () => {
    const again = buildSparkCarData();
    expect(Array.from(again.positions)).toEqual(Array.from(car.positions));
    expect(Array.from(again.colours)).toEqual(Array.from(car.colours));
    expect(Array.from(buildSparkWheelData(1).positions)).toEqual(Array.from(rightWheel.positions));
    expect(Array.from(buildSparkWheelData(-1).colours)).toEqual(Array.from(leftWheel.colours));
  });

  // ---- the wheels (task 36.4.10): built around their own axle so that rotation about x rolls them ----------------------
  // A wheel: tyre 24 segments (4 x 24 = 96 triangles), rim disc 24 (96), hub 12 (4 x 12 = 48), five spokes of 12 (60): 300.
  // The axle is at (0, 0, 0) and runs along x; the tyre is 0.22 wide (x -0.11 to 0.11) and the outer face of the rim is 0.01
  // beyond it (x 0.12 on the right side, -0.12 on the left side), 0.76 + 0.12 = 0.88 on the car. The tyre radius is 0.34, so
  // the wheel spans y and z from -0.34 to 0.34, centred on the axle.
  describe('the wheels', () => {
    const wheelPart = (data: CarMeshData, name: string): CarPart => {
      const found = data.parts.find((p) => p.name === name);
      if (found === undefined) throw new Error(`no wheel part ${name}`);
      return found;
    };

    it('a wheel is four parts, tyre, rim, hub and spokes, of 96, 96, 48 and 60 triangles; with the body the car has body + 4 x 300', () => {
      for (const data of [rightWheel, leftWheel]) {
        expect(data.parts.map((p) => [p.name, p.triangleCount])).toEqual([
          ['tyre', 96],
          ['rim', 96],
          ['hub', 48],
          ['spokes', 60],
        ]);
        expect(data.triangleCount).toBe(300);
        expect(data.positions.length).toBe(300 * 9);
        expect(data.colours.length).toBe(300 * 9);
      }
      const bodyParts = car.parts.reduce((sum, p) => sum + p.triangleCount, 0);
      expect(car.triangleCount + 4 * rightWheel.triangleCount).toBe(bodyParts + 1200);
      // The wheel parts are no longer in the body mesh.
      for (const name of ['tyres', 'rims', 'hubs', 'spokes', 'tyre', 'rim', 'hub']) {
        expect(car.parts.map((p) => p.name)).not.toContain(name);
      }
    });

    it.each([
      [1, -0.11, 0.12],
      [-1, -0.12, 0.11],
    ] as Array<[1 | -1, number, number]>)('side %i: the box is centred on the axle in y and z, x from %f to %f', (side, minX, maxX) => {
      const data = side > 0 ? rightWheel : leftWheel;
      const b = bounds(data.positions);
      // Centred on the axle in y and z: the tyre (radius 0.34) is the widest part, so the box is -0.34 to 0.34 in both.
      expect(b.min[1]).toBeCloseTo(-0.34, 6);
      expect(b.max[1]).toBeCloseTo(0.34, 6);
      expect(b.min[2]).toBeCloseTo(-0.34, 6);
      expect(b.max[2]).toBeCloseTo(0.34, 6);
      expect((b.min[1] as number) + (b.max[1] as number)).toBeCloseTo(0, 6);
      expect((b.min[2] as number) + (b.max[2] as number)).toBeCloseTo(0, 6);
      expect(b.min[0]).toBeCloseTo(minX, 6);
      expect(b.max[0]).toBeCloseTo(maxX, 6);
    });

    it('the four wheels stand where they stood in the one-mesh car: x +-0.76, y 0.34, z +-1.3, with the rim face at |x| 0.88', () => {
      expect(WHEEL_PLACEMENTS.map((p) => [p.side, p.x, p.y, p.z])).toEqual([
        [1, 0.76, 0.34, 1.3],
        [1, 0.76, 0.34, -1.3],
        [-1, -0.76, 0.34, 1.3],
        [-1, -0.76, 0.34, -1.3],
      ]);
      for (const place of WHEEL_PLACEMENTS) {
        const data = place.side > 0 ? rightWheel : leftWheel;
        const b = bounds(data.positions);
        const outer = place.side > 0 ? (b.max[0] as number) + place.x : -((b.min[0] as number) + place.x);
        expect(outer).toBeCloseTo(0.88, 6); // the outer face of the rim, on the outer side
        expect(place.y + (b.min[1] as number)).toBeCloseTo(0, 6); // the tyre touches the ground
        expect(place.y + (b.max[1] as number)).toBeCloseTo(0.68, 6);
        expect(place.z + (b.min[2] as number)).toBeCloseTo(place.z - 0.34, 6);
        expect(place.z + (b.max[2] as number)).toBeCloseTo(place.z + 0.34, 6);
      }
    });

    it('every wheel part is a closed solid with outward triangles: its signed volume is positive', () => {
      for (const data of [rightWheel, leftWheel]) {
        for (const part of data.parts) {
          expect(signedVolume(data.positions, part.firstTriangle, part.triangleCount), part.name).toBeGreaterThan(0);
        }
      }
    });

    it('the volumes: a tyre is a 24-sided prism, 0.359034 x 0.22 = 0.078988; a hub a 12-sided prism, 0.0075 x 0.005 = 0.0000375', () => {
      for (const data of [rightWheel, leftWheel]) {
        const tyre = wheelPart(data, 'tyre');
        const hub = wheelPart(data, 'hub');
        expect(signedVolume(data.positions, tyre.firstTriangle, tyre.triangleCount)).toBeCloseTo(0.078988, 4);
        expect(signedVolume(data.positions, hub.firstTriangle, hub.triangleCount)).toBeCloseTo(0.0000375, 6);
      }
    });

    it('the left wheel is the right wheel mirrored across x: the same volume and the box mirrored', () => {
      const b = bounds(rightWheel.positions);
      const m = bounds(leftWheel.positions);
      expect(m.min[0]).toBeCloseTo(-(b.max[0] as number), 6);
      expect(m.max[0]).toBeCloseTo(-(b.min[0] as number), 6);
      expect(m.min[1]).toBeCloseTo(b.min[1] as number, 6);
      expect(m.max[2]).toBeCloseTo(b.max[2] as number, 6);
      for (const name of ['tyre', 'rim', 'hub', 'spokes']) {
        const r = wheelPart(rightWheel, name);
        const l = wheelPart(leftWheel, name);
        expect(signedVolume(leftWheel.positions, l.firstTriangle, l.triangleCount), name).toBeCloseTo(
          signedVolume(rightWheel.positions, r.firstTriangle, r.triangleCount),
          6,
        );
      }
    });

    it('five spokes reach out to the rim: the spokes part spans about +-0.25 in y and z (rim radius 0.25), on the outer side only', () => {
      const spokes = wheelPart(rightWheel, 'spokes');
      const b = bounds(rightWheel.positions.subarray(spokes.firstTriangle * 9, (spokes.firstTriangle + spokes.triangleCount) * 9));
      // The spokes point at 0, 72, 144, 216 and 288 degrees from +z. The tip of the first is at z 0.25 and nothing reaches
      // further in z. The highest tip is the one at 72 degrees: y = 0.25 sin 72 = 0.23776, and the corner of the spoke (0.012
      // wide) adds 0.012 cos 72 = 0.00371, so 0.24147. (90 degrees is not one of the five, so y never gets to 0.25.)
      expect(b.max[2]).toBeGreaterThan(0.249);
      expect(b.max[2]).toBeLessThan(0.2512);
      expect(b.max[1]).toBeGreaterThan(0.2378 - 0.002);
      expect(b.max[1]).toBeLessThan(0.2378 + 0.004);
      expect(b.min[0]).toBeGreaterThan(0.114); // the spokes stand on the rim disc: x 0.115 to 0.12
      expect(b.max[0]).toBeCloseTo(0.12, 6);
    });
  });
});

describe('the sources', () => {
  it('car-mesh.ts writes no colour of its own, takes no model or image, and uses no random numbers or clock', () => {
    const source = viewSource('car-mesh.ts');
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}/);
    expect(source).not.toMatch(/0x[0-9a-fA-F]{6}/);
    expect(source).not.toContain('three/examples');
    expect(source).not.toMatch(/GLTF|OBJLoader|TextureLoader|ImageLoader/);
    expect(source).not.toContain('Math.random');
    expect(source).not.toContain('Date.now');
  });

  it('subject-view.ts builds the car from the mesh data with vertex colours and adds no scene light, and the old boxes car is gone', () => {
    const source = viewSource('subject-view.ts');
    expect(source).toContain('buildSparkCarData');
    expect(source).toContain('buildSparkWheelData');
    expect(source).toContain('wheelAngleRad');
    expect(source).toContain('rotation.x');
    expect(source).toContain('vertexColors: true');
    expect(source).toContain('carModel');
    expect(source).not.toMatch(/AmbientLight|DirectionalLight|PointLight|HemisphereLight|SpotLight/);
    expect(source).not.toContain('BoxGeometry');
    expect(source).not.toContain('CylinderGeometry');
    expect(source).not.toContain('buildCar(');
  });

  it('car-mesh.ts adds no scene light either', () => {
    expect(viewSource('car-mesh.ts')).not.toMatch(/AmbientLight|DirectionalLight|PointLight|HemisphereLight|SpotLight/);
  });
});
