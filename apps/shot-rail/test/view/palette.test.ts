/// <reference types="vite/client" />
// Palette contrast and drift tests (task 47.2).
//
// Source lines these tests should catch:
//   - lighten PANEL_BACKGROUND in palette.ts so a pair falls below 4.5;
//   - change --panel-bg in index.html only (the palette is not changed);
//   - change MARK_COLOUR in timeline.ts to another hex.
import { describe, expect, it } from 'vitest';
import * as palette from '../../src/view/palette.js';
import {
  CONTROL_BORDER,
  NON_TEXT_CONTRAST_MIN,
  NON_TEXT_PAIRS,
  PAGE_BACKGROUND,
  PANEL_BACKGROUND,
  TEXT,
  TEXT_PAIRS,
  WARNING,
} from '../../src/view/palette.js';
import { contrastRatio } from '../../src/logic/contrast.js';
import { CONTRAST_MIN_RATIO } from '../../src/logic/constants.js';
import indexHtml from '../../index.html?raw';

const viewFiles = import.meta.glob('../../src/view/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

describe('text pairs reach the text minimum', () => {
  it.each(TEXT_PAIRS.map((p) => [p.label, p.foreground, p.background] as const))(
    '%s',
    (_label, foreground, background) => {
      expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(CONTRAST_MIN_RATIO);
    },
  );
});

describe('non-text pairs reach the non-text minimum', () => {
  it.each(NON_TEXT_PAIRS.map((p) => [p.label, p.foreground, p.background] as const))(
    '%s',
    (_label, foreground, background) => {
      expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(NON_TEXT_CONTRAST_MIN);
    },
  );
});

describe('hand-worked ratios', () => {
  it('text on page is about 16.06', () => {
    expect(contrastRatio(TEXT, PAGE_BACKGROUND)).toBeCloseTo(16.06, 1);
  });
  it('warning on panel is about 9.03', () => {
    expect(contrastRatio(WARNING, PANEL_BACKGROUND)).toBeCloseTo(9.03, 1);
  });
  it('control border on panel is about 3.76', () => {
    expect(contrastRatio(CONTROL_BORDER, PANEL_BACKGROUND)).toBeCloseTo(3.76, 1);
  });
});

describe('index.html and the view files agree with the palette', () => {
  it('finds the view files', () => {
    expect(Object.keys(viewFiles).length).toBeGreaterThan(15);
  });

  it('the :root variables in index.html equal the palette constants', () => {
    const variables: ReadonlyArray<readonly [string, string]> = [
      ['--page-bg', palette.PAGE_BACKGROUND],
      ['--panel-bg', palette.PANEL_BACKGROUND],
      ['--view-bg', palette.VIEW_BACKGROUND],
      ['--control-bg', palette.CONTROL_BACKGROUND],
      ['--border', palette.BORDER],
      ['--control-border', palette.CONTROL_BORDER],
      ['--text', palette.TEXT],
      ['--text-muted', palette.TEXT_MUTED],
      ['--focus', palette.FOCUS_RING],
      ['--warning', palette.WARNING],
    ];
    const rootMatch = /:root\s*\{([^}]*)\}/.exec(indexHtml);
    const rootBlock = rootMatch === null ? '' : (rootMatch[1] ?? '');
    const problems: string[] = [];
    if (rootMatch === null) problems.push(':root block: not found');
    for (const [name, expected] of variables) {
      const found = new RegExp(`${name}\\s*:\\s*(#[0-9a-fA-F]{6})(?![0-9a-zA-Z_-])`).exec(rootBlock);
      if (found === null || found[1] === undefined) {
        problems.push(`${name}: not found`);
      } else if (found[1].toLowerCase() !== expected.toLowerCase()) {
        problems.push(`${name}: index.html ${found[1].toLowerCase()}, palette ${expected.toLowerCase()}`);
      }
    }
    expect(problems, problems.join('; ')).toEqual([]);
  });

  it('every colour in index.html and the view files is a palette colour', () => {
    const paletteColours = new Set(
      Object.values(palette).flatMap((v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? [v.toLowerCase()] : [])),
    );
    const sources: Array<readonly [string, string]> = [['index.html', indexHtml]];
    for (const [path, text] of Object.entries(viewFiles)) {
      const name = path.split('/').pop() ?? path;
      if (name === 'palette.ts') continue;
      sources.push([name, text]);
    }
    const strays: string[] = [];
    for (const [name, text] of sources) {
      for (const m of text.matchAll(/(?:#|0x)([0-9a-fA-F]{6})(?![0-9a-zA-Z_-])/g)) {
        const colour = '#' + (m[1] ?? '').toLowerCase();
        if (!paletteColours.has(colour)) strays.push(`${name}: ${colour}`);
      }
    }
    expect(strays, `colours not in the palette: ${strays.join(', ')}`).toEqual([]);
  });
});
