// The wheels of the Spark car turn with the distance travelled (task 36.4.10). This runs subject-view.ts in Node: it uses
// Three.js groups and meshes only (no WebGL), so the wheel meshes can be read after showFrame. The expected angles are
// worked out from the pure rules (wheel-roll.ts) and the baked poses of the real rig, never from the view's own table:
//   angle at frame f = (distance travelled up to frame f) / 0.34.
// By hand: the default road is 120 m long and a lap is 240 displayed frames, so the car moves 0.5 m a frame on average,
// which is 0.5 / 0.34 = 1.470588 rad = 84.26 degrees a frame; after 240 frames the wheels have turned 120 / 0.34 = 352.94 rad.
//
// Source lines these tests should catch: wheels that do not turn, that turn the wrong way, that remember the last frame (a
// scrub back must give that frame's angle), that start again at a lap, that build the table on every frame, or an overview
// (carModel: false) that has wheels.
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROAD_POINTS } from '../../src/logic/default-road.js';
import { SAMPLE_SHOTS } from '../../src/logic/samples.js';
import { CameraRig } from '../../src/view/camera-rig.js';
import type { RigSettings } from '../../src/view/camera-rig.js';
import { WHEEL_PLACEMENTS } from '../../src/view/car-mesh.js';
import { createSubjectView } from '../../src/view/subject-view.js';
import { cumulativeDistances, wheelAngleRad } from '../../src/view/wheel-roll.js';
import type { Position3 } from '../../src/view/wheel-roll.js';

const RADIUS = 0.34;
const sample = SAMPLE_SHOTS[0];
const roadPoints = DEFAULT_ROAD_POINTS.map((p) => ({ x: p.x, y: p.y, z: p.z }));

const settings = (frames: number): RigSettings => ({
  shotLengthFrames: frames,
  mainCameraId: 'cam-1',
  cameras: [{ id: 'cam-1', shotType: sample.shotType, ...sample.placement }],
  road: { points: roadPoints.map((p) => ({ ...p })), closed: true },
  subjectKind: 'car',
});

const bakedRig = (frames: number): CameraRig => {
  const rig = new CameraRig();
  rig.setSettings(settings(frames));
  const outcome = rig.tick();
  if (outcome === null || !outcome.ok) throw new Error('the test rig could not bake');
  return rig;
};

/** The expected distance table, from the rig's own baked poses, using the pure rule (not the view). */
const expectedTable = (rig: CameraRig): Float64Array => {
  const scratch = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  const positions: Position3[] = [];
  for (let frame = 0; frame < rig.shotLengthFrames; frame++) {
    rig.evaluateSubject(frame, scratch);
    positions.push({ x: scratch.position.x, y: scratch.position.y, z: scratch.position.z });
  }
  return cumulativeDistances(positions);
};

describe('the wheels of the subject view', () => {
  it('there are four wheel meshes at the places of WHEEL_PLACEMENTS, children of the car group, and they start unturned', () => {
    const view = createSubjectView(roadPoints);
    expect(view.wheels.length).toBe(4);
    for (let i = 0; i < 4; i++) {
      const wheel = view.wheels[i];
      const place = WHEEL_PLACEMENTS[i];
      expect(wheel?.position.x).toBeCloseTo(place?.x ?? 0, 12);
      expect(wheel?.position.y).toBeCloseTo(place?.y ?? 0, 12);
      expect(wheel?.position.z).toBeCloseTo(place?.z ?? 0, 12);
      expect(wheel?.rotation.x).toBe(0);
      expect(wheel?.parent?.parent).toBe(view.car); // wheel -> the lowered inner group -> the car group
    }
    view.dispose();
  });

  it('the front and the rear wheel of a side share one geometry, and the two sides have their own (mirrored) one', () => {
    const view = createSubjectView(roadPoints);
    const [rightFront, rightRear, leftFront, leftRear] = view.wheels;
    expect(rightFront?.geometry).toBe(rightRear?.geometry);
    expect(leftFront?.geometry).toBe(leftRear?.geometry);
    expect(rightFront?.geometry).not.toBe(leftFront?.geometry);
    view.dispose();
  });

  it('showFrame turns all four wheels about x by the distance travelled up to that frame divided by the radius', () => {
    const rig = bakedRig(600);
    const table = expectedTable(rig);
    const view = createSubjectView(roadPoints);
    view.showFrame(rig, 0);
    for (const wheel of view.wheels) expect(wheel.rotation.x).toBe(0);
    view.showFrame(rig, 10);
    const expected = wheelAngleRad(table[10] as number, RADIUS);
    expect(expected).toBeGreaterThan(5); // 10 frames at the quick start of a lap are about 7 m, 20 rad: the sign is positive
    for (const wheel of view.wheels) {
      expect(wheel.rotation.x).toBeCloseTo(expected, 12);
      expect(wheel.rotation.y).toBe(0);
      expect(wheel.rotation.z).toBe(0);
    }
    view.dispose();
  });

  it('scrubbing back gives the angle of that frame, with no memory of the frame before', () => {
    const rig = bakedRig(600);
    const table = expectedTable(rig);
    const view = createSubjectView(roadPoints);
    view.showFrame(rig, 10);
    const at10 = (view.wheels[0] as { rotation: { x: number } }).rotation.x;
    view.showFrame(rig, 200);
    expect((view.wheels[0] as { rotation: { x: number } }).rotation.x).toBeCloseTo(wheelAngleRad(table[200] as number, RADIUS), 12);
    view.showFrame(rig, 10);
    expect((view.wheels[0] as { rotation: { x: number } }).rotation.x).toBe(at10);
    view.showFrame(rig, 0);
    expect((view.wheels[3] as { rotation: { x: number } }).rotation.x).toBe(0);
    view.dispose();
  });

  it('past the first lap the wheels keep turning: frame 300 is further round than frame 239, and 240 frames is 120 m = 352.94 rad', () => {
    const rig = bakedRig(600);
    const table = expectedTable(rig);
    const view = createSubjectView(roadPoints);
    const angleAt = (frame: number): number => {
      view.showFrame(rig, frame);
      return (view.wheels[0] as { rotation: { x: number } }).rotation.x;
    };
    expect(angleAt(300)).toBeGreaterThan(angleAt(239));
    expect(angleAt(300)).toBeCloseTo(wheelAngleRad(table[300] as number, RADIUS), 12);
    expect(Math.abs(angleAt(240) - 352.94)).toBeLessThan(0.2); // 120 m / 0.34 m, within the chord error
    expect(angleAt(480)).toBeGreaterThan(2 * 352);
    view.dispose();
  });

  it('after a re-bake with another shot length the table follows the new bake', () => {
    const rig = bakedRig(240);
    const view = createSubjectView(roadPoints);
    view.showFrame(rig, 100);
    rig.setSettings(settings(120));
    expect(rig.tick()?.ok).toBe(true);
    const table = expectedTable(rig);
    expect(table.length).toBe(120);
    view.showFrame(rig, 100);
    expect((view.wheels[1] as { rotation: { x: number } }).rotation.x).toBeCloseTo(wheelAngleRad(table[100] as number, RADIUS), 12);
    rig.setSettings(settings(600));
    expect(rig.tick()?.ok).toBe(true);
    const longer = expectedTable(rig);
    view.showFrame(rig, 599);
    expect((view.wheels[2] as { rotation: { x: number } }).rotation.x).toBeCloseTo(wheelAngleRad(longer[599] as number, RADIUS), 12);
    view.dispose();
  });

  it('the distance table is built once per bake, not on every frame: after the first showFrame each call reads the pose once', () => {
    const rig = bakedRig(240);
    const view = createSubjectView(roadPoints);
    let calls = 0;
    const original = rig.evaluateSubject.bind(rig);
    rig.evaluateSubject = (frame, out) => {
      calls++;
      return original(frame, out);
    };
    view.showFrame(rig, 5); // builds the table: 240 poses, and the pose of this frame
    expect(calls).toBe(240 + 1);
    calls = 0;
    for (let frame = 0; frame < 50; frame++) view.showFrame(rig, frame);
    expect(calls).toBe(50); // one pose for each call and no table
    view.dispose();
  });

  it('with carModel: false there are no wheels and no car mesh, the car group is still exposed and still follows the pose', () => {
    const rig = bakedRig(240);
    const view = createSubjectView(roadPoints, { carModel: false });
    expect(view.wheels.length).toBe(0);
    expect(view.car.children.length).toBe(0);
    view.showFrame(rig, 30);
    const scratch = { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
    rig.evaluateSubject(30, scratch);
    expect(view.car.position.x).toBeCloseTo(scratch.position.x, 9);
    expect(view.car.position.z).toBeCloseTo(scratch.position.z, 9);
    view.dispose();
  });
});
