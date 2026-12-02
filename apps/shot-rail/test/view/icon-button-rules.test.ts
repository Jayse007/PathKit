// Names and tooltips of the icon-only controls (task 36.4.5a: design R9, Property 21; Requirements 18.1, 18.2).
// Expected strings are written by hand. The key rows compare the names with the key map (logic/key-map.ts), so a
// key changed there without its name here makes this test fail.
//
// Source lines these tests should catch:
//   - change the Left arrow key in key-map.ts (step back) without the name here;
//   - give the camera chip's x a key in its name or tooltip (it has none);
//   - drop the key from a tooltip.
import { describe, expect, it } from 'vitest';
import { PRIMARY_KEYS } from '../../src/logic/key-map.js';
import { iconButtonText, removeCameraText } from '../../src/view/icon-button-rules.js';

describe('iconButtonText: the names, with the key', () => {
  it('step back, play, pause and step forward', () => {
    expect(iconButtonText('step-back', false).name).toBe('Step back (Left arrow)');
    expect(iconButtonText('play', false).name).toBe('Play (Space)');
    expect(iconButtonText('play', true).name).toBe('Pause (Space)');
    expect(iconButtonText('step-forward', false).name).toBe('Step forward (Right arrow)');
  });

  it('step back and step forward do not depend on whether the shot is playing', () => {
    expect(iconButtonText('step-back', true)).toEqual(iconButtonText('step-back', false));
    expect(iconButtonText('step-forward', true)).toEqual(iconButtonText('step-forward', false));
  });
});

describe('iconButtonText: the tooltips (the Hint line copies them)', () => {
  it('each tooltip starts with the name, so it holds the key, and then says what the button does', () => {
    const cases: ReadonlyArray<readonly [Parameters<typeof iconButtonText>[0], boolean, string]> = [
      ['step-back', false, 'Step back (Left arrow). Go back one frame and pause.'],
      ['play', false, 'Play (Space). Play the shot from the current frame, at 30 frames per second. It stops at the last frame.'],
      ['play', true, 'Pause (Space). Pause on the current frame.'],
      ['step-forward', false, 'Step forward (Right arrow). Go forward one frame and pause.'],
    ];
    const problems: string[] = [];
    for (const [id, playing, expected] of cases) {
      const got = iconButtonText(id, playing).tooltip;
      if (got !== expected) problems.push(`${id} playing ${String(playing)}: "${got}", expected "${expected}"`);
    }
    expect(problems, problems.join('; ')).toEqual([]);
  });
});

describe('the keys in the names are the keys of the key map', () => {
  const keyOf = (action: string): string | undefined => PRIMARY_KEYS.find((row) => row.action === action)?.key;

  it('Space plays and pauses, Left steps back, Right steps forward', () => {
    expect(keyOf('toggle-play')).toBe(' ');
    expect(keyOf('step-back')).toBe('ArrowLeft');
    expect(keyOf('step-forward')).toBe('ArrowRight');
  });
});

describe('removeCameraText: the x on a camera chip has no key', () => {
  it('the name and the tooltip are both "Remove cam-2"', () => {
    expect(removeCameraText('cam-2')).toEqual({ name: 'Remove cam-2', tooltip: 'Remove cam-2' });
    expect(removeCameraText('cam-6')).toEqual({ name: 'Remove cam-6', tooltip: 'Remove cam-6' });
  });

  it('throws an Error naming the id when it is empty', () => {
    expect(() => removeCameraText('')).toThrow(/removeCameraText/);
  });
});
