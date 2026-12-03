/// <reference types="vite/client" />
// The Spark car's baked shading (task 36.4.9b: design R10, restyle-brief.md section 7, Requirements 3.1, 3.20).
// The shading is painted into the vertex colours; the scene has no light. Every expected number is worked out by hand
// from the brief's recipe and written here as a literal:
//
//   light direction L = (-0.35, 0.85, 0.40), length sqrt(1.005) = 1.0024969, so L = (-0.349128, 0.847883, 0.399004)
//   t        = clamp(0.5 + 0.5 x dot(n, L), 0, 1) ^ 1.15
//   shadow   = (base x 0.58) mixed 30 percent toward the shadow tint
//   highlight = (base x 1.06) mixed toward warm white by 12 percent x the base brightness
//   face     = mix(shadow, highlight, t) x heightFactor(y), each channel held between 0 and 1
//   heightFactor = 0.72 at y 0, 1 at y 0.55, smoothstep between (0.86 at y 0.275)
//
// "Base brightness": the brief does not define it. The reading used here, and in the code, is the relative luminance of the
// base colour in LINEAR space: 0.2126 R + 0.7152 G + 0.0722 B. The hand-worked faces use a white base (luminance 1), so the
// factor is the whole 12 percent. A black base (luminance 0) gets no warm white at all, which a separate test checks.
//
// Colours in linear space (worked out by hand from the sRGB curve): the shadow tint #1b2136 is (0.01096, 0.01521, 0.03689)
// and warm white #fff1dc is (1, 0.8796, 0.7157). White base: shadow = 0.58 x 0.7 + 0.3 x tint = (0.40929, 0.41056, 0.41707),
// highlight = 1.06 x 0.88 + 0.12 x white = (1.0528, 1.03835, 1.01868).
// The lit amount t: up-facing 0.91305, side-facing (+x) 0.27500, down-facing 0.05168 (each worked out from the formula).
//
// Source lines these tests should catch: swap the sign of the light's x; apply the height factor to a light (a flat
// colour); drop the 1.15 exponent; use the wrong brightness for the highlight; leave a colour literal in car-shading.ts.
import { describe, expect, it } from 'vitest';
import {
  HEIGHT_FULL_Y_M,
  LIGHT_DIRECTION,
  faceColour,
  heightFactor,
  linearToSrgb,
  mix,
  relativeLuminance,
  shadeFace,
  srgbToLinear,
} from '../../src/view/car-shading.js';
import type { Rgb } from '../../src/view/car-shading.js';

const viewFiles = import.meta.glob('../../src/view/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const viewSource = (file: string): string => {
  const found = Object.entries(viewFiles).find(([path]) => (path.split('/').pop() ?? path) === file);
  if (found === undefined) throw new Error(`no view file ${file}`);
  return found[1];
};

const WHITE: Rgb = { r: 1, g: 1, b: 1 };
const BLACK: Rgb = { r: 0, g: 0, b: 0 };
const TOLERANCE = 2e-3; // the hand-worked numbers carry about four digits

// Normals. The two "towards" and "away" normals are the light direction and its opposite, so t is 1 and 0.
const UP = { x: 0, y: 1, z: 0 };
const DOWN = { x: 0, y: -1, z: 0 };
const SIDE = { x: 1, y: 0, z: 0 };
const TOWARDS_LIGHT = { x: -0.349128, y: 0.847883, z: 0.399004 };
const AWAY_FROM_LIGHT = { x: 0.349128, y: -0.847883, z: -0.399004 };

const expectNear = (actual: Rgb, expected: readonly [number, number, number], tolerance: number = TOLERANCE): void => {
  expect(Math.abs(actual.r - expected[0]), `r ${actual.r} against ${expected[0]}`).toBeLessThan(tolerance);
  expect(Math.abs(actual.g - expected[1]), `g ${actual.g} against ${expected[1]}`).toBeLessThan(tolerance);
  expect(Math.abs(actual.b - expected[2]), `b ${actual.b} against ${expected[2]}`).toBeLessThan(tolerance);
};

describe('srgbToLinear and linearToSrgb', () => {
  it('white is (1, 1, 1) and black is (0, 0, 0)', () => {
    expect(srgbToLinear('#ffffff')).toEqual({ r: 1, g: 1, b: 1 });
    expect(srgbToLinear('#000000')).toEqual({ r: 0, g: 0, b: 0 });
  });

  it('a middle grey and a very dark grey: 128 is 0.21586 (the curve), 10 is 10 / 255 / 12.92 = 0.003035 (the straight part)', () => {
    expectNear(srgbToLinear('#808080'), [0.21586, 0.21586, 0.21586], 1e-4);
    expectNear(srgbToLinear('#0a0a0a'), [0.003035, 0.003035, 0.003035], 1e-5);
  });

  it('the two shading colours: #1b2136 and #fff1dc (worked out by hand)', () => {
    expectNear(srgbToLinear('#1b2136'), [0.01096, 0.01521, 0.03689], 5e-5);
    expectNear(srgbToLinear('#fff1dc'), [1, 0.8796, 0.7157], 5e-4);
  });

  it('turning a colour to linear and back gives the same colour, in lower case', () => {
    for (const hex of ['#ff8a4d', '#1b2136', '#fff1dc', '#000000', '#ffffff', '#808080', '#15171d', '#d5d9e2']) {
      expect(linearToSrgb(srgbToLinear(hex)), hex).toBe(hex);
    }
  });

  it('throws an Error that names a colour that is not #rrggbb', () => {
    expect(() => srgbToLinear('ff8a4d')).toThrowError('ff8a4d');
    expect(() => srgbToLinear('#12345')).toThrowError('#12345');
  });
});

describe('mix, relativeLuminance and the light', () => {
  it('mix goes from a at 0 to b at 1, per channel', () => {
    expect(mix(BLACK, WHITE, 0.25)).toEqual({ r: 0.25, g: 0.25, b: 0.25 });
    expect(mix({ r: 1, g: 0.5, b: 0 }, { r: 0, g: 0.5, b: 1 }, 0)).toEqual({ r: 1, g: 0.5, b: 0 });
    expect(mix({ r: 1, g: 0.5, b: 0 }, { r: 0, g: 0.5, b: 1 }, 1)).toEqual({ r: 0, g: 0.5, b: 1 });
  });

  it('relativeLuminance in linear space: white 1, black 0, pure red 0.2126, pure green 0.7152, grey 0.5', () => {
    expect(relativeLuminance(WHITE)).toBeCloseTo(1, 12);
    expect(relativeLuminance(BLACK)).toBe(0);
    expect(relativeLuminance({ r: 1, g: 0, b: 0 })).toBeCloseTo(0.2126, 12);
    expect(relativeLuminance({ r: 0, g: 1, b: 0 })).toBeCloseTo(0.7152, 12);
    expect(relativeLuminance({ r: 0.5, g: 0.5, b: 0.5 })).toBeCloseTo(0.5, 12);
  });

  it('the light direction is (-0.35, 0.85, 0.40) made unit length, with a negative x (catches a swapped sign)', () => {
    // Length sqrt(0.1225 + 0.7225 + 0.16) = sqrt(1.005) = 1.0024969, so each component is the raw value divided by it.
    const length = Math.sqrt(1.005);
    expect(LIGHT_DIRECTION.x).toBeCloseTo(-0.35 / length, 12);
    expect(LIGHT_DIRECTION.y).toBeCloseTo(0.85 / length, 12);
    expect(LIGHT_DIRECTION.z).toBeCloseTo(0.4 / length, 12);
    // The same numbers to six digits, worked out by hand: 0.35 / 1.0024969 = 0.349128, 0.85 / 1.0024969 = 0.847883.
    expect(LIGHT_DIRECTION.x).toBeCloseTo(-0.349128, 5);
    expect(LIGHT_DIRECTION.y).toBeCloseTo(0.847883, 5);
    expect(LIGHT_DIRECTION.z).toBeCloseTo(0.399004, 5);
    expect(LIGHT_DIRECTION.x).toBeLessThan(0);
    expect(Math.hypot(LIGHT_DIRECTION.x, LIGHT_DIRECTION.y, LIGHT_DIRECTION.z)).toBeCloseTo(1, 12);
  });
});

describe('the height factor', () => {
  it('0.72 at the ground, 0.86 half way (smoothstep 0.5), 1 at 0.55 m and above', () => {
    expect(HEIGHT_FULL_Y_M).toBe(0.55);
    expect(heightFactor(0)).toBeCloseTo(0.72, 12);
    expect(heightFactor(0.275)).toBeCloseTo(0.86, 12);
    expect(heightFactor(0.55)).toBeCloseTo(1, 12);
    expect(heightFactor(1.2)).toBeCloseTo(1, 12);
    expect(heightFactor(-0.1)).toBeCloseTo(0.72, 12);
  });
});

describe('shadeFace on a white base, facing away from the light (t = 0): the shadow colour times the height factor', () => {
  // shadow = (0.40929, 0.41056, 0.41707)
  it.each([
    [0, 0.72, [0.29469, 0.29560, 0.30029]],
    [0.275, 0.86, [0.35199, 0.35308, 0.35868]],
    [0.55, 1, [0.40929, 0.41056, 0.41707]],
  ] as Array<[number, number, [number, number, number]]>)('height %f (factor %f)', (height, _factor, expected) => {
    expectNear(shadeFace(WHITE, AWAY_FROM_LIGHT, height), expected);
  });
});

describe('shadeFace on a white base, facing the light (t = 1): the highlight colour times the height factor, held at 1', () => {
  // highlight = (1.0528, 1.03835, 1.01868)
  it.each([
    [0, [0.75802, 0.74761, 0.73345]],
    [0.275, [0.90541, 0.89298, 0.87607]],
    [0.55, [1, 1, 1]], // 1.0528, 1.03835 and 1.01868 are all held at 1
  ] as Array<[number, [number, number, number]]>)('height %f', (height, expected) => {
    expectNear(shadeFace(WHITE, TOWARDS_LIGHT, height), expected);
  });
});

describe('shadeFace on a white base: an up-facing, a down-facing and a side-facing face at three heights', () => {
  // face = (shadow + t x (highlight - shadow)) x factor, with t 0.91305 (up), 0.05168 (down) and 0.27500 (side).
  // At 0.55 m the factor is 1: up (0.99684, 0.98376, 0.96637), down (0.44255, 0.44301, 0.44816), side (0.58625, 0.58322, 0.58251).
  it.each([
    ['up', 0, UP, [0.71773, 0.70831, 0.69579]],
    ['up', 0.275, UP, [0.85729, 0.84604, 0.83108]],
    ['up', 0.55, UP, [0.99684, 0.98376, 0.96637]],
    ['down', 0, DOWN, [0.31863, 0.31897, 0.32267]],
    ['down', 0.275, DOWN, [0.38059, 0.38099, 0.38542]],
    ['down', 0.55, DOWN, [0.44255, 0.44301, 0.44816]],
    ['side', 0, SIDE, [0.4221, 0.41992, 0.41941]],
    ['side', 0.275, SIDE, [0.50417, 0.50157, 0.50096]],
    ['side', 0.55, SIDE, [0.58625, 0.58322, 0.58251]],
  ] as Array<[string, number, { x: number; y: number; z: number }, [number, number, number]]>)(
    '%s face at height %f',
    (_name, height, normal, expected) => {
      expectNear(shadeFace(WHITE, normal, height), expected);
    },
  );

  it('an up-facing face is lighter than a side-facing face, and that is lighter than a down-facing face', () => {
    const body = srgbToLinear('#ff8a4d');
    const up = relativeLuminance(shadeFace(body, UP, 0.5));
    const side = relativeLuminance(shadeFace(body, SIDE, 0.5));
    const down = relativeLuminance(shadeFace(body, DOWN, 0.5));
    expect(up).toBeGreaterThan(side);
    expect(side).toBeGreaterThan(down);
  });

  it('a higher part of the car is lighter than the same face near the ground', () => {
    const body = srgbToLinear('#ff8a4d');
    expect(relativeLuminance(shadeFace(body, SIDE, 0.55))).toBeGreaterThan(relativeLuminance(shadeFace(body, SIDE, 0)));
  });
});

describe('the brightness of the base decides how much warm white the highlight gets', () => {
  it('a black base stays black when it faces the light (no warm white is added to nothing)', () => {
    expectNear(shadeFace(BLACK, TOWARDS_LIGHT, 0.55), [0, 0, 0], 1e-6);
  });

  it('a black base facing away is the shadow tint at 30 percent: (0.00329, 0.00456, 0.01107)', () => {
    expectNear(shadeFace(BLACK, AWAY_FROM_LIGHT, 0.55), [0.00329, 0.00456, 0.01107], 5e-4);
  });
});

describe('flat colours and the range of the result', () => {
  it('a flat colour (a light) is returned unchanged, whatever the normal and the height', () => {
    const light = srgbToLinear('#eaf7ff');
    for (const normal of [UP, DOWN, SIDE]) {
      for (const height of [0, 0.3, 0.55]) expect(faceColour(light, normal, height, true)).toEqual(light);
    }
  });

  it('a shaded colour goes through shadeFace', () => {
    const body = srgbToLinear('#ff8a4d');
    expect(faceColour(body, UP, 0.3, false)).toEqual(shadeFace(body, UP, 0.3));
  });

  it('every channel of every result is between 0 and 1', () => {
    const bases = ['#ff8a4d', '#232733', '#1b2434', '#15171d', '#ffffff', '#000000'].map(srgbToLinear);
    for (const base of bases) {
      for (const normal of [UP, DOWN, SIDE, TOWARDS_LIGHT, AWAY_FROM_LIGHT, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }]) {
        for (const height of [-0.2, 0, 0.1, 0.275, 0.55, 1.4]) {
          const face = shadeFace(base, normal, height);
          for (const value of [face.r, face.g, face.b]) {
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  it('a normal that is not unit length gives the same face as the unit normal', () => {
    const body = srgbToLinear('#ff8a4d');
    const a = shadeFace(body, { x: 0, y: 1, z: 0 }, 0.4);
    const b = shadeFace(body, { x: 0, y: 5, z: 0 }, 0.4);
    expect(b.r).toBeCloseTo(a.r, 12);
    expect(b.g).toBeCloseTo(a.g, 12);
    expect(b.b).toBeCloseTo(a.b, 12);
  });

  it('throws an Error that names a normal of zero length, or a height that is not a number', () => {
    expect(() => shadeFace(WHITE, { x: 0, y: 0, z: 0 }, 0.3)).toThrowError(/normal/);
    expect(() => shadeFace(WHITE, UP, Number.NaN)).toThrowError('NaN');
  });
});

describe('the source of car-shading.ts', () => {
  it('writes no colour of its own, imports no Three.js, and takes the shading colours from car-profile.ts', () => {
    const source = viewSource('car-shading.ts');
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}/);
    expect(source).not.toMatch(/0x[0-9a-fA-F]{6}/);
    expect(source).not.toMatch(/from\s+'three'/);
    expect(source).toContain("from './car-profile.js'");
    expect(source).toContain('shadowTint');
    expect(source).toContain('warmWhite');
  });
});
