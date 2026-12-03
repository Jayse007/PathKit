// Wheel roll (task 36.4.10): how far a wheel has turned when the car has travelled a distance. Pure: no Three.js, no DOM,
// no clock, no I/O, so a test may import it. subject-view.ts uses it to turn the four wheels of the Spark car.
//
// A wheel that rolls without slipping turns by (distance travelled) / (radius) radians. The wheel's axle runs along x and
// the car's front is +z. A wheel rolling toward +z turns about +x by a POSITIVE angle: rotating about +x takes the top of
// the wheel (0, r, 0) toward +z (z' = r sin a) and the contact point at the bottom (0, -r, 0) toward -z, which is where it
// must go relative to the axle for the contact point to stay still on the road while the axle moves forward.
//
// The distance comes from the car's own baked poses, one per displayed frame, summed as a running total, so the angle at any
// frame is looked up (scrubbing needs no earlier state) and the distance goes on growing past the first lap (the poses repeat
// every lap, but the running total keeps adding the steps).
//
// The wheel angle is the distance travelled, so at some speeds it looks slow or backwards on screen (a wheel with five spokes
// looks the same every 72 degrees, and frames are 1 / 30 s apart): that is how a frame sequence shows a turning wheel.

/** A position of the car (metres). Only x, y and z are read. */
export interface Position3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * The angle in radians that a wheel of radius `radiusM` has turned after rolling `distanceM`: distance / radius. Positive for
 * a distance toward the front of the car. Throws an Error naming the value when the radius is not a number above 0 or the
 * distance is not a finite number.
 */
export function wheelAngleRad(distanceM: number, radiusM: number): number {
  if (!Number.isFinite(radiusM) || radiusM <= 0) {
    throw new Error(`wheelAngleRad: the radius must be a number above 0, got ${String(radiusM)}`);
  }
  if (!Number.isFinite(distanceM)) {
    throw new Error(`wheelAngleRad: the distance must be a finite number, got ${String(distanceM)}`);
  }
  return distanceM / radiusM;
}

/**
 * The distance travelled up to each position: element i is the sum of the straight-line steps between positions 0 and i, so
 * element 0 is 0 and the table never goes down. `positions` is one position per displayed frame (the rig's baked car pose).
 * The steps are chords, about 0.5 m long on the default road, a tiny bit shorter than the arc. Allocates (a Float64Array of the
 * same length): build it once per bake, never per frame. Throws an Error naming the value (and the position number) when a
 * coordinate is not finite. The input is not changed.
 */
export function cumulativeDistances(positions: readonly Position3[]): Float64Array {
  const table = new Float64Array(positions.length);
  let total = 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i] as Position3;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
      throw new Error(
        `cumulativeDistances: position ${i} is not finite (x ${String(p.x)}, y ${String(p.y)}, z ${String(p.z)})`,
      );
    }
    if (i > 0) {
      const q = positions[i - 1] as Position3;
      total += Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
    }
    table[i] = total;
  }
  return table;
}
