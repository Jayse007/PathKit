/// <reference types="vite/client" />
// The Status line and the main view caption (look-check fixes of 3 December 2026). Every expected string is written by hand.
//
// Why the Status line went stale (found in the code, not guessed):
//   - sampleLoadedMessage() returned a fixed text, 'Loaded the sample shot "X". The timeline is paused at frame 0.', and main.ts
//     wrote it once at start and after a sample was loaded. Nothing writes the Status line when the frame changes (the Timeline
//     does not touch it), so the sentence stayed after the User scrubbed or played to another frame: no longer true.
//   - applySettings(next, message) in main.ts writes `message` to the Status line. The Controls panel passes '' for a placement
//     change (bearing, height, distance) and for a Shot_Length change, and withShotType gives '' when the type was not
//     converted, so the Status line was set to an empty string: blank. onSelect did the same with the empty message of
//     planMainChange when no camera was converted.
// The rule now: a message says what was done and the new value, never where the Timeline is.
//
// Source lines these tests should catch: put "paused at frame 0" back in the sample message, return '' for a changed setting,
// forget the value, show a different camera in the caption, or let the caption grow past the main view.
import { describe, expect, it } from 'vitest';
import { CAMERA_IDS } from '../../src/logic/constants.js';
import type { SampleShot } from '../../src/logic/samples.js';
import type { RigSettings } from '../../src/view/camera-rig.js';
import { mainCameraMessage } from '../../src/view/coverage-grid-rules.js';
import { settingsChangedMessage } from '../../src/view/controls-rules.js';
import { computeLayoutSizes, stageCaptionText } from '../../src/view/layout-rules.js';
import { sampleLoadedMessage } from '../../src/view/samples-menu-rules.js';

const mainFiles = import.meta.glob('../../src/main.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const base: RigSettings = {
  shotLengthFrames: 240,
  mainCameraId: 'cam-1',
  cameras: [
    { id: 'cam-1', shotType: 'orbit', bearingDeg: 0, heightM: 1.5, horizontalDistanceM: 8, lensMm: 35 },
    { id: 'cam-2', shotType: 'orbit', bearingDeg: 90, heightM: 1, horizontalDistanceM: 6, lensMm: 50 },
  ],
  road: { points: [], closed: true },
  subjectKind: 'car',
};

/** `base` with the main camera's fields changed (and optionally the shot length). */
function changed(patch: Partial<RigSettings['cameras'][number]>, shotLengthFrames: number = base.shotLengthFrames): RigSettings {
  return {
    ...base,
    shotLengthFrames,
    cameras: base.cameras.map((c) => (c.id === 'cam-1' ? { ...c, ...patch } : { ...c })),
  };
}

describe('settingsChangedMessage: the Status line after a setting changed (never blank, never a frame)', () => {
  it('a bearing change states the new bearing', () => {
    expect(settingsChangedMessage(base, changed({ bearingDeg: 30 }))).toBe('Bearing: 30°.');
  });

  it('a height change states the new height, and a distance change the new horizontal distance', () => {
    expect(settingsChangedMessage(base, changed({ heightM: 2.5 }))).toBe('Height: 2.5 m.');
    expect(settingsChangedMessage(base, changed({ horizontalDistanceM: 10 }))).toBe('Horizontal distance: 10 m.');
  });

  it('a shot type change and a Shot_Length change state the new value', () => {
    expect(settingsChangedMessage(base, changed({ shotType: 'push-in' }))).toBe('Shot type: push-in.');
    expect(settingsChangedMessage(base, changed({}, 120))).toBe('Shot length: 120 frames.');
  });

  it('a lens change states the new lens', () => {
    expect(settingsChangedMessage(base, changed({ lensMm: 85 }))).toBe('Lens: 85 mm.');
  });

  it('two changes at once give both sentences, in the order bearing, height, distance, type, lens, length', () => {
    expect(settingsChangedMessage(base, changed({ heightM: 2, bearingDeg: -45 }, 300))).toBe(
      'Bearing: -45°. Height: 2 m. Shot length: 300 frames.',
    );
  });

  it('a number with floating-point noise is shown as typed: 0.1 + 0.2 is 0.3, and a long fraction is cut to 3 decimals', () => {
    expect(settingsChangedMessage(base, changed({ heightM: 0.1 + 0.2 }))).toBe('Height: 0.3 m.');
    expect(settingsChangedMessage(base, changed({ bearingDeg: 12.34567 }))).toBe('Bearing: 12.346°.');
  });

  it('when nothing differs (the same value typed again) it says so instead of going blank', () => {
    expect(settingsChangedMessage(base, changed({}))).toBe('Nothing changed.');
  });

  it('only the main camera counts: a change to another camera does not show, a new main camera is compared with itself', () => {
    const other: RigSettings = {
      ...base,
      cameras: base.cameras.map((c) => (c.id === 'cam-2' ? { ...c, bearingDeg: 180 } : { ...c })),
    };
    expect(settingsChangedMessage(base, other)).toBe('Nothing changed.');
    const newMain: RigSettings = { ...base, mainCameraId: 'cam-2' };
    expect(settingsChangedMessage(base, newMain)).toBe('Nothing changed.');
  });

  it('does not change its arguments', () => {
    const before = JSON.stringify(base);
    const next = changed({ bearingDeg: 10 });
    const nextBefore = JSON.stringify(next);
    settingsChangedMessage(base, next);
    expect(JSON.stringify(base)).toBe(before);
    expect(JSON.stringify(next)).toBe(nextBefore);
  });
});

describe('mainCameraMessage: the Status line after a camera was made the main camera', () => {
  it('says which camera is main when no camera was converted (the plan message is empty)', () => {
    expect(mainCameraMessage('cam-2', '')).toBe('Main camera: cam-2.');
  });

  it('keeps the conversion sentences after it', () => {
    expect(
      mainCameraMessage('cam-2', 'cam-1 changed from push-in to orbit. Only the main camera can be a rail shot.'),
    ).toBe('Main camera: cam-2. cam-1 changed from push-in to orbit. Only the main camera can be a rail shot.');
  });
});

describe('sampleLoadedMessage: says what was loaded and nothing about the Timeline', () => {
  const orbit: SampleShot = {
    name: 'Orbit around the car',
    shotType: 'orbit',
    placement: { bearingDeg: 0, heightM: 1.5, horizontalDistanceM: 8, lensMm: 35 },
    shotLengthFrames: 240,
  };

  it('is exactly: Loaded the sample shot "Orbit around the car".', () => {
    expect(sampleLoadedMessage(orbit)).toBe('Loaded the sample shot "Orbit around the car".');
  });

  it('never names a frame or says the Timeline is paused (the frame changes later and the line is not rewritten)', () => {
    for (const name of ['Orbit around the car', 'Push-in from a low camera', 'Crane up']) {
      const text = sampleLoadedMessage({ ...orbit, name });
      expect(text).not.toMatch(/frame/i);
      expect(text).not.toMatch(/paused/i);
      expect(text).not.toMatch(/timeline/i);
    }
  });

  it('none of the messages above states a frame number', () => {
    const texts = [
      settingsChangedMessage(base, changed({ bearingDeg: 30 })),
      settingsChangedMessage(base, changed({}, 120)),
      settingsChangedMessage(base, changed({})),
      mainCameraMessage('cam-3', ''),
    ];
    for (const text of texts) expect(text).not.toMatch(/\bat frame \d|\bframe \d/i);
  });
});

describe('stageCaptionText: the main view caption (design.md: "Main camera view · cam-1")', () => {
  it('is "Main camera view · " and the id of the main camera, with a middle dot', () => {
    expect(stageCaptionText('cam-1')).toBe('Main camera view \u00b7 cam-1');
    expect(stageCaptionText('cam-6')).toBe('Main camera view · cam-6');
  });

  it('throws an Error that names an id that is empty', () => {
    expect(() => stageCaptionText('')).toThrowError(/""/);
  });

  it('fits the main view at 1280 x 640 and 1366 x 640 on one line: at most 24 characters, at 9 px each with 22 px of padding and border', () => {
    // The longest id is "cam-6" (all six are 5 characters), so the longest text is 24 characters. 9 px a character is more
    // than a 13 px system font needs (about 7), and the caption keeps a 12 px gap on each side of the main view.
    const longest = Math.max(...CAMERA_IDS.map((id) => stageCaptionText(id).length));
    expect(longest).toBe(24);
    const widest = longest * 9 + 22; // 238 px
    expect(widest).toBeLessThanOrEqual(computeLayoutSizes(1280, 640).mainWidth - 24); // 708 - 24 = 684
    expect(widest).toBeLessThanOrEqual(computeLayoutSizes(1366, 640).mainWidth - 24); // 794 - 24 = 770
  });
});

describe('main.ts uses these rules', () => {
  const source = Object.values(mainFiles)[0] ?? '';

  it('writes the caption, the setting messages and the main camera message through the pure rules, and has no "The timeline is paused" sentence', () => {
    expect(source).toContain('stageCaptionText');
    expect(source).toContain('settingsChangedMessage');
    expect(source).toContain('mainCameraMessage');
    expect(source).not.toContain('The timeline is paused');
  });
});
