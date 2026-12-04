/// <reference types="vite/client" />
// Stylesheet check (task 57.1): the check mark of the Thirds and Safe area boxes is drawn only when the box is ticked.
// Task 36.4.3c drew it in both states, so an unticked box looked ticked. This reverses that on purpose: a state must not
// depend on colour alone. An unticked box is an empty rounded square with the control fill and the strong border.
//
// It reads the <style> text of index.html, as focus-ring.test.ts does.
//
// Source line it should catch:
//   - delete the `.check-box input:not(:checked) + svg` rule from index.html, or change its selector to `:checked`
//     (test a fails);
//   - delete the `.check-box input:checked + svg` rule (test b fails);
//   - delete `pointer-events: none` from the `.check-box svg` rule (test c fails).
import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';

/** The text between <style> and </style>, with the /* ... *\/ comments removed. Throws when there is no style element. */
function styleText(html: string): string {
  const found = /<style[^>]*>([\s\S]*?)<\/style>/.exec(html);
  if (found === null) throw new Error('index.html has no <style> element');
  return (found[1] ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Whitespace in a selector written as one space, so the match does not depend on line breaks. */
function squash(selector: string): string {
  return selector.replace(/\s+/g, ' ').trim();
}

/** The bodies of every rule that has `selector` as one item of its comma list (compared exactly, whitespace squashed). */
function ruleBodies(css: string, selector: string): string[] {
  const wanted = squash(selector);
  const bodies: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const items = (m[1] ?? '').split(',').map(squash);
    if (items.includes(wanted)) bodies.push(m[2] ?? '');
  }
  return bodies;
}

const HIDES_ICON = /(?<![-\w])(?:opacity\s*:\s*0(?![.\d])|visibility\s*:\s*hidden)/;

describe('ruleBodies', () => {
  it('matches a selector exactly, in a comma list too, and ignores a longer selector', () => {
    const css = '.a .b { x: 1; } .b, .c { x: 2; } .c:hover { x: 3; }';
    expect(ruleBodies(css, '.b')).toEqual([' x: 2; ']);
    expect(ruleBodies(css, '.c')).toEqual([' x: 2; ']);
    expect(ruleBodies(css, '.a .b')).toEqual([' x: 1; ']);
    expect(ruleBodies(css, '.d')).toEqual([]);
  });

  it('does not take ":checked" for ":not(:checked)"', () => {
    const css = '.k input:not(:checked) + svg { opacity: 0; }';
    expect(ruleBodies(css, '.k input:checked + svg')).toEqual([]);
    expect(ruleBodies(css, '.k input:not(:checked) + svg')).toEqual([' opacity: 0; ']);
  });
});

describe('the check mark of the guide boxes (task 57)', () => {
  const css = (): string => styleText(indexHtml);

  it('a. the icon is hidden when the box is not ticked (opacity: 0 or visibility: hidden)', () => {
    const bodies = ruleBodies(css(), '.check-box input:not(:checked) + svg');
    expect(bodies.length, 'no ".check-box input:not(:checked) + svg" rule in index.html').toBeGreaterThan(0);
    expect(bodies.some((body) => HIDES_ICON.test(body)), 'that rule neither sets opacity: 0 nor visibility: hidden').toBe(true);
  });

  it('b. the rule for the ticked state is still there', () => {
    const bodies = ruleBodies(css(), '.check-box input:checked + svg');
    expect(bodies.length, 'no ".check-box input:checked + svg" rule in index.html').toBeGreaterThan(0);
    expect(bodies.some((body) => HIDES_ICON.test(body)), 'the ticked state must not hide the icon').toBe(false);
  });

  it('c. the icon still takes no pointer events', () => {
    const bodies = ruleBodies(css(), '.check-box svg');
    expect(bodies.some((body) => /pointer-events\s*:\s*none/.test(body)), 'no pointer-events: none on ".check-box svg"').toBe(true);
  });
});
