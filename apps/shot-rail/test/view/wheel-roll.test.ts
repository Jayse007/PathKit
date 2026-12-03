// Wheel roll (task 36.4.10): the angle a wheel has turned for the distance the car has travelled, and the table of distances
// from the baked poses. Every expected value is worked out by hand:
//   - angle = distance / radius: 0.5 m at the tyre radius 0.34 m is 0.5 / 0.34 = 1.470588 rad = 84.2585 degrees;
//   - a wheel with five spokes looks the same every 360 / 5 = 72 degrees, so 84.2585 degrees looks like 12.2585 degrees
//     forward per frame;
//   - the default road is 120.0017 m long and a lap is 8 s = 240 displayed frames at 30 fps, so the car moves 0.5 m per
//     frame on average (15 m/s). The Frame_Remap eases the speed: u + A sin(2 pi u) / (2 pi) with A = 0.5 has the speed
//     1 + A cos(2 pi u) times the average, so 1.5 x 0.5 = 0.75 m a frame at the start of a lap and 0.5 x 0.5 = 0.25 m a frame
//     half way round (the largest step is 3 times the smallest: the S1 spike prints 2.99998).
// The sign: a wheel with its axle along x, rolling toward +z, turns about +x by a POSITIVE angle. A rotation about +x by a
// takes (0, y, z) to (0, y cos a - z sin a, y sin a + z cos a). The bottom point (0, -r, 0) goes to z' = -r sin a, which is
// backward (toward -z) relative to the axle; for a small angle that is -r a = -distance, exactly the distance the axle has
// moved forward, so the contact point stays still on the road. (The top point goes forward, +r sin a.)
//
// Source lines these tests should catch: divide by the diameter, use the wrong sign, forget the first position (the table
// must start at 0), reset the distance at a lap, or let a bad number through.
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROAD_POINTS } from '../../src/logic/default-road.js';
import { SAMPLE_SHOTS } from '../../src/logic/samples.js';
import { CameraRig } from '../../src/view/camera-rig.js';
import type { RigSettings } from '../../src/view/camera-rig.js';
import { WHEELS } from '../../src/view/car-profile.js';
import { cumulativeDistances, wheelAngleRad } from '../../src/view/wheel-roll.js';
import type { Position3 } from '../../src/view/wheel-roll.js';

const RADIUS = 0.34;

describe('wheelAngleRad: distance divided by radius', () => {
  it('the tyre radius is 0.34 m', () => {
    expect(WHEELS.radius).toBe(RADIUS);
  });

  it('no distance is no angle; 0.5 m is 1.470588 rad; one circumference (2 pi x 0.34 = 2.136283 m) is 2 pi', () => {
    expect(wheelAngleRad(0, RADIUS)).toBe(0);
    expect(wheelAngleRad(0.5, RADIUS)).toBeCloseTo(1.470588, 6);
    expect(wheelAngleRad(2 * Math.PI * RADIUS, RADIUS)).toBeCloseTo(2 * Math.PI, 12);
    expect(wheelAngleRad(1, 0.5)).toBe(2);
    expect(wheelAngleRad(-0.5, RADIUS)).toBeCloseTo(-1.470588, 6); // a distance backward turns the other way
  });

  it('0.5 m a frame is 84.26 degrees; the five spokes repeat every 72 degrees, so it looks like 12.26 degrees forward a frame', () => {
    const degrees = (wheelAngleRad(0.5, RADIUS) * 180) / Math.PI;
    expect(degrees).toBeCloseTo(84.2585, 3);
    expect(360 / WHEELS.spokes).toBe(72);
    expect(degrees % 72).toBeCloseTo(12.2585, 3);
  });

  it('the sign: rolling forward (+z) by a small distance turns a wheel about +x so that its contact point stays still on the road', () => {
    const distance = 0.001;
    const a = wheelAngleRad(distance, RADIUS);
    expect(a).toBeGreaterThan(0);
    // The bottom point (0, -r, 0) after a rotation about +x by a is at z' = -r sin a, relative to the axle. The axle moved
    // forward by the distance, so in the world the point is at z = distance - r sin a, which is 0 (still), to first order.
    const bottomZ = -RADIUS * Math.sin(a);
    expect(distance + bottomZ).toBeCloseTo(0, 8);
    // The top point (0, r, 0) goes forward: z' = +r sin a, twice the speed of the axle in the world.
    expect(RADIUS * Math.sin(a)).toBeGreaterThan(0);
  });

  it('throws an Error that names a radius that is not above 0 and a distance that is not finite', () => {
    expect(() => wheelAngleRad(1, 0)).toThrowError('0');
    expect(() => wheelAngleRad(1, -0.34)).toThrowError('-0.34');
    expect(() => wheelAngleRad(1, Number.NaN)).toThrowError('NaN');
    expect(() => wheelAngleRad(1, Number.POSITIVE_INFINITY)).toThrowError('Infinity');
    expect(() => wheelAngleRad(Number.NaN, RADIUS)).toThrowError('NaN');
    expect(() => wheelAngleRad(Number.NEGATIVE_INFINITY, RADIUS)).toThrowError('-Infinity');
  });
});

describe('cumulativeDistances: the distance travelled up to each position', () => {
  it('a straight line of positions 0.5 m apart gives 0, 0.5, 1, 1.5, 2', () => {
    const line: Position3[] = [0, 1, 2, 3, 4].map((k) => ({ x: 0, y: 0, z: 0.5 * k }));
    expect(Array.from(cumulativeDistances(line))).toEqual([0, 0.5, 1, 1.5, 2]);
  });

  it('the steps are straight-line distances in 3D: (0,0,0) to (3,0,4) is 5, then up 12 more is 17', () => {
    const path: Position3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 3, y: 0, z: 4 },
      { x: 3, y: 12, z: 4 },
    ];
    expect(Array.from(cumulativeDistances(path))).toEqual([0, 5, 17]);
  });

  it('no positions give an empty table; one position gives [0]; a car standing still gives zeros', () => {
    expect(cumulativeDistances([]).length).toBe(0);
    expect(Array.from(cumulativeDistances([{ x: 4, y: 5, z: 6 }]))).toEqual([0]);
    const still: Position3[] = [1, 2, 3].map(() => ({ x: 4, y: 5, z: 6 }));
    expect(Array.from(cumulativeDistances(still))).toEqual([0, 0, 0]);
  });

  it('is a Float64Array, and does not change the positions it is given', () => {
    const path: Position3[] = [
      { x: 1, y: 2, z: 3 },
      { x: 4, y: 6, z: 3 },
    ];
    const copy = JSON.parse(JSON.stringify(path)) as Position3[];
    const table = cumulativeDistances(path);
    expect(table).toBeInstanceOf(Float64Array);
    expect(path).toEqual(copy);
  });

  it('throws an Error that names the position and the value when a coordinate is not finite', () => {
    expect(() =>
      cumulativeDistances([
        { x: 0, y: 0, z: 0 },
        { x: Number.NaN, y: 0, z: 0 },
      ]),
    ).toThrowError(/position 1.*NaN/);
    expect(() => cumulativeDistances([{ x: 0, y: Number.POSITIVE_INFINITY, z: 0 }])).toThrowError(/position 0.*Infinity/);
    expect(() => cumulativeDistances([{ x: 0, y: 0, z: Number.NEGATIVE_INFINITY }])).toThrowError(/-Infinity/);
  });
});

describe('the table from the real baked car (default road, a shot of 600 frames = 2.5 laps)', () => {
  const sample = SAMPLE_SHOTS[0];
  const settings = (frames: number): RigSettings => ({
    shotLengthFrames: frames,
    mainCameraId: 'cam-1',
    cameras: [{ id: 'cam-1', shotType: sample.shotType, ...sample.placement }],
    road: { points: DEFAULT_ROAD_POINTS.map((p) => ({ x: p.x, y: p.y, z: p.z })), closed: true },
    subjectKind: 'car',
  });
  const rig = new CameraRig();
  rig.setSettings(settings(600));
  const outcome = rig.tick();
  const positions: Position3[] = [];
  const scratch = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  for (let frame = 0; frame < rig.shotLengthFrames; frame++) {
    rig.evaluateSubject(frame, scratch);
    positions.push({ x: scratch.position.x, y: scratch.position.y, z: scratch.position.z });
  }
  const table = cumulativeDistances(positions);

  it('the bake worked and the table has one distance for each of the 600 frames, starting at 0', () => {
    expect(outcome?.ok).toBe(true);
    expect(rig.shotLengthFrames).toBe(600);
    expect(table.length).toBe(600);
    expect(table[0]).toBe(0);
  });

  it('a lap (240 frames) is the road length, 120 m, and the distance goes on growing past it (240 m at frame 480), never back', () => {
    expect(Math.abs((table[240] as number) - 120)).toBeLessThan(0.05); // the chords are a hair shorter than the 120.0017 m arc
    expect(Math.abs((table[480] as number) - 240)).toBeLessThan(0.1);
    expect(table[300] as number).toBeGreaterThan(table[240] as number);
    for (let i = 1; i < table.length; i++) expect(table[i] as number).toBeGreaterThanOrEqual(table[i - 1] as number);
    // The pose repeats every lap, but the distance does not: the frame 240 pose is the frame 0 pose.
    expect(positions[240]?.x).toBeCloseTo(positions[0]?.x ?? 0, 3);
    expect(positions[240]?.z).toBeCloseTo(positions[0]?.z ?? 0, 3);
  });

  it('on average the car moves 0.5 m a frame (15 m/s), which is 84.26 degrees of wheel a frame', () => {
    const meanStep = (table[240] as number) / 240;
    expect(meanStep).toBeCloseTo(0.5, 3);
    expect((wheelAngleRad(meanStep, RADIUS) * 180) / Math.PI).toBeCloseTo(84.26, 1);
  });

  it('the speed eases: about 0.75 m in the first frame and about 0.25 m a frame half way round (each within 0.1)', () => {
    const step = (i: number): number => (table[i] as number) - (table[i - 1] as number);
    expect(Math.abs(step(1) - 0.75)).toBeLessThan(0.1);
    expect(Math.abs(step(120) - 0.25)).toBeLessThan(0.1);
    // Every step is between 0.15 and 0.85 m (0.25 to 0.75 with the whole-frame rounding of the baked frames).
    for (let i = 1; i < table.length; i++) {
      expect(step(i)).toBeGreaterThan(0.15);
      expect(step(i)).toBeLessThan(0.85);
    }
  });
});
