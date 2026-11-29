/// <reference types="vite/client" />
// Reduced-motion tests (task 49.2, Requirements 19.5, 19.6).
//
// Source lines these tests should catch:
//   - make transitionMs ignore `reduced`;
//   - delete the prefers-reduced-motion block from index.html;
//   - make the playback, Timeline or remap code read the motion preference.
import { describe, expect, it } from 'vitest';
import { transitionMs } from '../../src/logic/motion-preference.js';
import indexHtml from '../../index.html?raw';

const sources = import.meta.glob(
  ['../../src/logic/*.ts', '../../src/view/timeline.ts', '../../src/view/camera-rig.ts', '../../src/logic/frame-remap.ts', '../../src/logic/playback.ts'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

// Removes /* ... */ blocks, <!-- ... --> blocks and // line comments. A '//' right after ':' (a URL) is kept.
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<!:)\/\/[^\n]*/g, '');
}

describe('transitionMs', () => {
  it.each([
    [200, true, 0],
    [200, false, 200],
    [0, true, 0],
    [0, false, 0],
    [350, true, 0],
    [350, false, 350],
  ] as const)('transitionMs(%d, %s) is %d', (base, reduced, expected) => {
    expect(transitionMs(base, reduced)).toBe(expected);
  });

  it.each([-1, NaN, Infinity, -Infinity])('transitionMs(%d, false) throws a RangeError naming transitionMs', (bad) => {
    expect(() => transitionMs(bad, false)).toThrow(RangeError);
    expect(() => transitionMs(bad, false)).toThrow(/transitionMs/);
  });
});

describe('playback, Timeline and remap code ignore the motion preference', () => {
  it('no file other than motion-preference.ts mentions it (comments removed)', () => {
    const names = Object.keys(sources);
    expect(names.length).toBeGreaterThan(0);
    for (const wanted of ['/src/view/timeline.ts', '/src/view/camera-rig.ts', '/src/logic/frame-remap.ts', '/src/logic/playback.ts']) {
      expect(
        names.some((n) => n.endsWith(wanted)),
        `${wanted} was not found by the glob`,
      ).toBe(true);
    }
    const words = ['motion-preference', 'transitionMs', 'prefers-reduced-motion', 'reducedMotion'];
    const failures: string[] = [];
    for (const [path, text] of Object.entries(sources)) {
      if (path.endsWith('/src/logic/motion-preference.ts')) continue;
      const code = stripComments(text);
      for (const word of words) {
        if (code.includes(word)) failures.push(`${path}: ${word}`);
      }
    }
    expect(failures, failures.join('; ')).toEqual([]);
  });
});

describe('index.html reduced-motion CSS', () => {
  // Text from the @media line to its matching closing brace, or '' when the block is absent.
  function mediaBlock(css: string): string {
    const start = css.indexOf('@media (prefers-reduced-motion: reduce)');
    if (start < 0) return '';
    const open = css.indexOf('{', start);
    if (open < 0) return '';
    let depth = 0;
    for (let i = open; i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') {
        depth--;
        if (depth === 0) return css.slice(start, i + 1);
      }
    }
    return '';
  }

  it('has a prefers-reduced-motion block with zero durations and no smooth scrolling', () => {
    const block = mediaBlock(stripComments(indexHtml));
    expect(block, 'the @media (prefers-reduced-motion: reduce) block is missing').not.toBe('');
    const required: ReadonlyArray<readonly [string, RegExp]> = [
      ['transition-duration: 0s', /transition-duration\s*:\s*0s(\s*!important)?\s*;/],
      ['animation-duration: 0s', /animation-duration\s*:\s*0s(\s*!important)?\s*;/],
      ['scroll-behavior: auto', /scroll-behavior\s*:\s*auto(\s*!important)?\s*;/],
    ];
    const missing = required.filter(([, pattern]) => !pattern.test(block)).map(([label]) => label);
    expect(missing, `missing from the block: ${missing.join(', ')}`).toEqual([]);
  });
});
