// The Spark car's baked shading (task 36.4.9b, design R10, restyle-brief.md section 7; Requirements 3.1, 3.20). Pure: no
// Three.js, no DOM, no clock, no I/O, so a test may import it. The mesh is built from this and car-profile.ts in task
// 36.4.9c.
//
// The scene has no light. The shading is worked out once per triangle, when the car is built, and painted into the vertex
// colours (so the About line "no lighting" stays true). Colours are linear RGB with channels from 0 to 1, which is what
// Three.js vertex colours are; the sRGB hex strings of the palette are turned to linear with srgbToLinear. Faces are not
// smoothed: every triangle has its own normal and its own colour.
//
// The recipe of the brief, for a face with a base colour, a normal and a centre height:
//   t         = clamp(0.5 + 0.5 x dot(normal, light), 0, 1) ^ 1.15, with the light direction (-0.35, 0.85, 0.40)
//   shadow    = (base x 0.58) mixed 30 percent toward the shadow tint
//   highlight = (base x 1.06) mixed toward warm white by 12 percent x the base brightness
//   face      = mix(shadow, highlight, t) x the height factor, each channel held between 0 and 1
// The height factor is 0.72 at the ground and 1 at 0.55 m, with a smoothstep between. "Base brightness" is not defined in
// the brief; the reading used here is the relative luminance of the base colour in linear space (0.2126 R + 0.7152 G +
// 0.0722 B). A flat colour (a light) is not shaded at all and has no height factor.
//
// The shadow tint and the warm white are not written here: they come from car-profile.ts (CAR_COLOURS), which takes them
// from palette.ts. This file has no colour literal.

import { CAR_COLOURS, clamp01, smoothstep } from './car-profile.js';

/** A colour in linear RGB, each channel from 0 to 1. */
export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** A direction in the car's own frame (x across, y up, z along). It does not have to be unit length. */
export interface Direction {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

// ---- the numbers of the recipe ------------------------------------------------------------------------------------

const LIGHT_X = -0.35;
const LIGHT_Y = 0.85;
const LIGHT_Z = 0.4;
const LIT_EXPONENT = 1.15;
const SHADOW_BRIGHTNESS = 0.58;
const SHADOW_TINT_AMOUNT = 0.3;
const HIGHLIGHT_BRIGHTNESS = 1.06;
const HIGHLIGHT_WHITE_AMOUNT = 0.12;
const HEIGHT_FACTOR_GROUND = 0.72;
/** The height from which the height factor is 1. */
export const HEIGHT_FULL_Y_M = 0.55;

const LUMINANCE_R = 0.2126;
const LUMINANCE_G = 0.7152;
const LUMINANCE_B = 0.0722;

const LIGHT_LENGTH = Math.hypot(LIGHT_X, LIGHT_Y, LIGHT_Z);
/** The light direction as a unit vector: (-0.349127, 0.847881, 0.398998). The shading is fixed in the car's own frame. */
export const LIGHT_DIRECTION: Direction = {
  x: LIGHT_X / LIGHT_LENGTH,
  y: LIGHT_Y / LIGHT_LENGTH,
  z: LIGHT_Z / LIGHT_LENGTH,
};

// ---- colour conversion --------------------------------------------------------------------------------------------

const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;
const SRGB_STRAIGHT_LIMIT = 0.04045;
const LINEAR_STRAIGHT_LIMIT = 0.0031308;

function srgbChannelToLinear(value: number): number {
  if (value >= 1) return 1; // exactly 1, whatever the rounding of (1 + 0.055) / 1.055
  return value <= SRGB_STRAIGHT_LIMIT ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
}

function linearChannelToSrgb(value: number): number {
  return value <= LINEAR_STRAIGHT_LIMIT ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;
}

/** "#rrggbb" as linear RGB. Throws an Error naming the value when it is not a #rrggbb colour. */
export function srgbToLinear(hex: string): Rgb {
  if (!HEX_COLOUR.test(hex)) throw new Error(`srgbToLinear: "${hex}" is not a #rrggbb colour`);
  const channel = (index: number): number => srgbChannelToLinear(parseInt(hex.slice(1 + 2 * index, 3 + 2 * index), 16) / 255);
  return { r: channel(0), g: channel(1), b: channel(2) };
}

/** Linear RGB as a lower-case "#rrggbb" (each channel held between 0 and 1, then rounded to a whole number of 255ths). */
export function linearToSrgb(colour: Rgb): string {
  const part = (value: number): string =>
    Math.round(clamp01(linearChannelToSrgb(clamp01(value))) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${part(colour.r)}${part(colour.g)}${part(colour.b)}`;
}

// ---- small colour maths -------------------------------------------------------------------------------------------

/** The colour `t` of the way from `a` to `b`, per channel. */
export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
}

function scale(colour: Rgb, factor: number): Rgb {
  return { r: colour.r * factor, g: colour.g * factor, b: colour.b * factor };
}

/** The relative luminance of a linear colour: 0.2126 R + 0.7152 G + 0.0722 B (0 for black, 1 for white). */
export function relativeLuminance(colour: Rgb): number {
  return LUMINANCE_R * colour.r + LUMINANCE_G * colour.g + LUMINANCE_B * colour.b;
}

const TINT_LINEAR = srgbToLinear(CAR_COLOURS.shadowTint);
const WARM_WHITE_LINEAR = srgbToLinear(CAR_COLOURS.warmWhite);

/** The factor from 0.72 at the ground to 1 at 0.55 m (a smoothstep between them; below 0 and above 0.55 it stays at the ends). */
export function heightFactor(centreHeight: number): number {
  return HEIGHT_FACTOR_GROUND + (1 - HEIGHT_FACTOR_GROUND) * smoothstep(centreHeight, 0, HEIGHT_FULL_Y_M);
}

// ---- shading ------------------------------------------------------------------------------------------------------

/**
 * The shaded colour of one face: `base` in linear RGB, the face `normal` (any length above 0) and the height of the face
 * centre in metres above the ground. Each channel of the result is between 0 and 1. Throws an Error naming the normal
 * when it has no length or is not finite, and the height when it is not a number.
 */
export function shadeFace(base: Rgb, normal: Direction, centreHeight: number): Rgb {
  const length = Math.hypot(normal.x, normal.y, normal.z);
  if (!Number.isFinite(length) || length === 0) {
    throw new Error(`shadeFace: the normal must have a length above 0, got (${normal.x}, ${normal.y}, ${normal.z})`);
  }
  if (!Number.isFinite(centreHeight)) {
    throw new Error(`shadeFace: the height must be a number, got ${String(centreHeight)}`);
  }
  const facing = (normal.x * LIGHT_DIRECTION.x + normal.y * LIGHT_DIRECTION.y + normal.z * LIGHT_DIRECTION.z) / length;
  const lit = Math.pow(clamp01(0.5 + 0.5 * facing), LIT_EXPONENT);
  const shadow = mix(scale(base, SHADOW_BRIGHTNESS), TINT_LINEAR, SHADOW_TINT_AMOUNT);
  const highlight = mix(
    scale(base, HIGHLIGHT_BRIGHTNESS),
    WARM_WHITE_LINEAR,
    HIGHLIGHT_WHITE_AMOUNT * relativeLuminance(base),
  );
  const face = scale(mix(shadow, highlight, lit), heightFactor(centreHeight));
  return { r: clamp01(face.r), g: clamp01(face.g), b: clamp01(face.b) };
}

/**
 * The colour a face gets: a flat colour (a light) comes back unchanged, with no shading and no height factor; any other
 * colour goes through shadeFace.
 */
export function faceColour(base: Rgb, normal: Direction, centreHeight: number, flat: boolean): Rgb {
  return flat ? base : shadeFace(base, normal, centreHeight);
}
