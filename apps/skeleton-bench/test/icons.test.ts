import { describe, expect, it } from 'vitest';
import { createIcon, ICON_PATHS } from '../src/ui/icons.js';

// Requirement 16.1. The icons are drawn in code in a 24 x 24 box and use currentColor only.

interface FakeNode {
  readonly tag: string;
  readonly attrs: Record<string, string>;
  readonly children: FakeNode[];
  setAttribute(name: string, value: string): void;
  appendChild(child: FakeNode): FakeNode;
}

function fakeDocument(): Document {
  const make = (tag: string): FakeNode => {
    const node: FakeNode = {
      tag,
      attrs: {},
      children: [],
      setAttribute(name, value) {
        node.attrs[name] = value;
      },
      appendChild(child) {
        node.children.push(child);
        return child;
      },
    };
    return node;
  };
  return { createElementNS: (_ns: string, tag: string) => make(tag) } as unknown as Document;
}

describe('icons', () => {
  it('has the three hand-written path strings', () => {
    expect(ICON_PATHS.play).toBe('M8 5L19 12L8 19Z');
    expect(ICON_PATHS.pause).toBe('M7 5h3.5v14H7z M13.5 5H17v14h-3.5z');
    expect(ICON_PATHS.stop).toBe('M6 6h12v12H6z');
  });

  it('createIcon builds a 24 x 24 svg that is hidden from screen readers and not focusable', () => {
    const svg = createIcon(fakeDocument(), 'pause') as unknown as FakeNode;
    expect(svg.tag).toBe('svg');
    expect(svg.attrs['viewBox']).toBe('0 0 24 24');
    expect(svg.attrs['aria-hidden']).toBe('true');
    expect(svg.attrs['focusable']).toBe('false');
    expect(svg.children.length).toBe(1);
    const path = svg.children[0]!;
    expect(path.tag).toBe('path');
    expect(path.attrs['d']).toBe('M7 5h3.5v14H7z M13.5 5H17v14h-3.5z');
    expect(path.attrs['fill']).toBe('currentColor');
  });

  it('uses no hex colour in any path or attribute', () => {
    for (const name of ['play', 'pause', 'stop'] as const) {
      const svg = createIcon(fakeDocument(), name) as unknown as FakeNode;
      const all = JSON.stringify([ICON_PATHS[name], svg.attrs, svg.children[0]!.attrs]);
      if (/#[0-9a-fA-F]{3,6}/.test(all)) throw new Error(`icon ${name}: hex colour found in ${all}`);
    }
  });
});
