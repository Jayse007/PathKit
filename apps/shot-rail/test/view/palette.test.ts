/// <reference types="vite/client" />
// Palette contrast and drift tests (task 47.2, extended by task 36.4.1 for the restyle: design R1, Property 14
// and Property 18). Every expected value below is written by hand from restyle-brief.md section 2; none is read
// from the code under test.
//
// Source lines these tests should catch:
//   - change ACCENT_GRADIENT_MID in palette.ts only (the ratio table and the :root table fail);
//   - change --panel-bg in index.html only (the palette is not changed);
//   - lighten PANEL_BACKGROUND in palette.ts so a pair falls below 4.5;
//   - put a colour literal that is not in the palette into a view file.
import { describe, expect, it } from 'vitest';
import * as palette from '../../src/view/palette.js';
import {
  ACCENT,
  ACCENT_GRADIENT_END,
  ACCENT_GRADIENT_MID,
  ACCENT_GRADIENT_START,
  ACCENT_TEXT,
  CONTROL_BACKGROUND,
  CONTROL_BORDER,
  NON_TEXT_CONTRAST_MIN,
  NON_TEXT_PAIRS,
  PAGE_BACKGROUND,
  PANEL_BACKGROUND,
  SELECTED_TINT,
  TEXT,
  TEXT_MUTED,
  TEXT_ON_ACCENT,
  TEXT_PAIRS,
  VIEW_BACKGROUND,
  WARNING,
  hexNumber,
  mixHex,
} from '../../src/view/palette.js';
import { contrastRatio } from '../../src/logic/contrast.js';
import { CONTRAST_MIN_RATIO } from '../../src/logic/constants.js';
import indexHtml from '../../index.html?raw';

const viewFiles = import.meta.glob('../../src/view/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

// The ratios of restyle-brief.md section 2 (computed 1 December 2026), keyed by the pair label in palette.ts.
const EXPECTED_TEXT_RATIOS: Readonly<Record<string, number>> = {
  'text on panel': 15.86,
  'text on page': 17.12,
  'text on control': 13.73,
  'text on view': 14.76,
  'muted on panel': 8.36,
  'muted on page': 9.02,
  'muted on view': 7.78,
  'muted on control': 7.24,
  'accent text on panel': 8.91,
  'accent text on selected tint': 6.51,
  'text on accent, gradient start': 9.49,
  'text on accent, gradient mid': 7.1,
  'text on accent, gradient end': 5.76,
  'warning on panel': 5.98,
  'warning on page': 6.45,
};

const EXPECTED_NON_TEXT_RATIOS: Readonly<Record<string, number>> = {
  'accent on panel': 7.54,
  'strong on panel': 3.47,
  'strong on control': 3.01,
  'orange fill on panel': 6.8,
  'focus ring on panel': 15.86,
};

const RATIO_TOLERANCE = 0.01;

describe('mixHex and hexNumber', () => {
  it('mixes colours per channel, rounded, in lower case', () => {
    expect(mixHex('#1d1f21', '#f2f2f1', 0.1)).toBe('#323436');
    expect(mixHex('#1d1f21', '#f2f2f1', 0.62)).toBe('#a1a2a2');
    expect(mixHex('#17181a', '#ff8a1f', 0.18)).toBe('#412d1b');
    expect(mixHex('#17181A', '#FF8A1F', 0)).toBe('#17181a');
    expect(mixHex('#17181a', '#ff8a1f', 1)).toBe('#ff8a1f');
  });

  it('turns a colour into the number Three.js takes', () => {
    expect(hexNumber('#20242a')).toBe(0x20242a);
    expect(hexNumber('#FFFFFF')).toBe(0xffffff);
    expect(hexNumber('#000000')).toBe(0);
  });

  it('throws naming the value for bad input', () => {
    expect(() => mixHex('red', '#ffffff', 0.5)).toThrow('red');
    expect(() => mixHex('#ffffff', '#12345', 0.5)).toThrow('#12345');
    expect(() => mixHex('#ffffff', '#000000', 1.5)).toThrow('1.5');
    expect(() => mixHex('#ffffff', '#000000', Number.NaN)).toThrow('NaN');
    expect(() => hexNumber('20242a')).toThrow('20242a');
  });
});

describe('the tokens have the values of the brief', () => {
  it('surface, text, accent and warning tokens', () => {
    const table: ReadonlyArray<readonly [string, string, string]> = [
      ['page', PAGE_BACKGROUND, '#0e0f11'],
      ['panel', PANEL_BACKGROUND, '#17181a'],
      ['view', VIEW_BACKGROUND, '#1d1f21'],
      ['control', CONTROL_BACKGROUND, '#232527'],
      ['line', palette.BORDER, '#303235'],
      ['strong', CONTROL_BORDER, '#6b6e73'],
      ['text', TEXT, '#f2f2f1'],
      ['muted', TEXT_MUTED, '#b0b2b5'],
      ['accent', ACCENT, '#ff8a1f'],
      ['gradient start', ACCENT_GRADIENT_START, '#ffa62e'],
      ['gradient mid', ACCENT_GRADIENT_MID, '#ff7a0d'],
      ['gradient end', ACCENT_GRADIENT_END, '#f26200'],
      ['accent text', ACCENT_TEXT, '#ffa24d'],
      ['text on accent', TEXT_ON_ACCENT, '#240d00'],
      ['warning', WARNING, '#ff5c7a'],
      ['selected tint', SELECTED_TINT, '#412d1b'],
      ['focus ring', palette.FOCUS_RING, '#f2f2f1'],
      // Task 59: the stage has its own colours. Lines that break these rows: set ROAD back to
      // mixHex(VIEW_BACKGROUND, TEXT, 0.1); set ROAD_CENTRE_LINE back to mixHex(VIEW_BACKGROUND, TEXT, 0.62);
      // set GRID_LINE back to BORDER; set GRID_CENTRE_LINE back to CONTROL_BORDER; set STAGE_BACKGROUND back to
      // VIEW_BACKGROUND.
      ['stage background', palette.STAGE_BACKGROUND, '#12213a'],
      ['road', palette.ROAD, '#4a5a7a'],
      ['road centre line', palette.ROAD_CENTRE_LINE, '#d5dae3'],
      ['grid line', palette.GRID_LINE, '#223a5e'],
      ['grid centre line', palette.GRID_CENTRE_LINE, '#4a6a9a'],
      ['main camera marker', palette.MAIN_CAMERA, '#ff8a1f'],
      ['other camera marker', palette.OTHER_CAMERA, '#b0b2b5'],
      ['car marker', palette.CAR_MARKER, '#f2f2f1'],
    ];
    const problems: string[] = [];
    for (const [name, actual, expected] of table) {
      if (actual.toLowerCase() !== expected) problems.push(`${name}: palette ${actual}, expected ${expected}`);
    }
    expect(problems, problems.join('; ')).toEqual([]);
  });

  it('the stage colours in number form match their strings', () => {
    const table: ReadonlyArray<readonly [string, number, number]> = [
      // Task 59. Line that breaks a row: make the *_HEX constant read a different string than its colour constant.
      ['STAGE_BACKGROUND_HEX', palette.STAGE_BACKGROUND_HEX, 0x12213a],
      ['GRID_LINE_HEX', palette.GRID_LINE_HEX, 0x223a5e],
      ['GRID_CENTRE_LINE_HEX', palette.GRID_CENTRE_LINE_HEX, 0x4a6a9a],
      ['ROAD_HEX', palette.ROAD_HEX, 0x4a5a7a],
      ['ROAD_CENTRE_LINE_HEX', palette.ROAD_CENTRE_LINE_HEX, 0xd5dae3],
      ['MAIN_CAMERA_HEX', palette.MAIN_CAMERA_HEX, 0xff8a1f],
      ['OTHER_CAMERA_HEX', palette.OTHER_CAMERA_HEX, 0xb0b2b5],
      ['CAR_MARKER_HEX', palette.CAR_MARKER_HEX, 0xf2f2f1],
      ['PAGE_BACKGROUND_HEX', palette.PAGE_BACKGROUND_HEX, 0x0e0f11],
    ];
    const problems: string[] = [];
    for (const [name, actual, expected] of table) {
      if (actual !== expected) problems.push(`${name}: ${actual.toString(16)}, expected ${expected.toString(16)}`);
    }
    expect(problems, problems.join('; ')).toEqual([]);
  });
});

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

describe('the pairs and their hand-written ratios', () => {
  const check = (
    pairs: readonly { readonly label: string; readonly foreground: string; readonly background: string }[],
    expected: Readonly<Record<string, number>>,
  ): string[] => {
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const pair of pairs) {
      seen.add(pair.label);
      const want = expected[pair.label];
      if (want === undefined) {
        problems.push(`${pair.label}: no hand-written ratio`);
        continue;
      }
      const got = contrastRatio(pair.foreground, pair.background);
      if (Math.abs(got - want) > RATIO_TOLERANCE) {
        problems.push(`${pair.label}: ratio ${got.toFixed(3)}, expected ${want}`);
      }
    }
    for (const label of Object.keys(expected)) {
      if (!seen.has(label)) problems.push(`${label}: pair missing from the palette`);
    }
    return problems;
  };

  it('every text pair matches the brief within 0.01 and none is missing', () => {
    const problems = check(TEXT_PAIRS, EXPECTED_TEXT_RATIOS);
    expect(problems, problems.join('; ')).toEqual([]);
  });

  it('every non-text pair matches the brief within 0.01 and none is missing', () => {
    const problems = check(NON_TEXT_PAIRS, EXPECTED_NON_TEXT_RATIOS);
    expect(problems, problems.join('; ')).toEqual([]);
  });
});

// ---- task 59: blue stage and slate road ------------------------------------------------------------------------------
// The ratios are the author's, measured on a real build (WCAG 2.x, two decimals); none is read from the code under test.
describe('the stage can be told apart from the road', () => {
  // Source line it should catch: set ROAD back to mixHex(VIEW_BACKGROUND, TEXT, 0.1) (ratio falls to 1.32).
  it('the road against the stage is 2.33', () => {
    expect(Math.abs(contrastRatio(palette.ROAD, palette.STAGE_BACKGROUND) - 2.33)).toBeLessThanOrEqual(RATIO_TOLERANCE);
  });

  // Source line it should catch: set ROAD_CENTRE_LINE back to mixHex(VIEW_BACKGROUND, TEXT, 0.62).
  it('the road centre line against the road is 4.93', () => {
    expect(Math.abs(contrastRatio(palette.ROAD_CENTRE_LINE, palette.ROAD) - 4.93)).toBeLessThanOrEqual(RATIO_TOLERANCE);
  });

  // Source line it should catch: set GRID_CENTRE_LINE back to CONTROL_BORDER.
  it('the grid centre line against the stage is 2.93', () => {
    expect(Math.abs(contrastRatio(palette.GRID_CENTRE_LINE, palette.STAGE_BACKGROUND) - 2.93)).toBeLessThanOrEqual(
      RATIO_TOLERANCE,
    );
  });

  // Source line it should catch: set GRID_LINE back to BORDER.
  it('the grid line against the stage is 1.41', () => {
    expect(Math.abs(contrastRatio(palette.GRID_LINE, palette.STAGE_BACKGROUND) - 1.41)).toBeLessThanOrEqual(
      RATIO_TOLERANCE,
    );
  });

  // Source line it should catch: set STAGE_BACKGROUND to a lighter blue, for example '#2a3f66'.
  it('the page text against the stage is 14.37', () => {
    expect(Math.abs(contrastRatio(palette.TEXT, palette.STAGE_BACKGROUND) - 14.37)).toBeLessThanOrEqual(RATIO_TOLERANCE);
  });

  // Source lines it should catch: write STAGE_BACKGROUND = VIEW_BACKGROUND, GRID_LINE = BORDER or
  // GRID_CENTRE_LINE = CONTROL_BORDER again (turning a stage constant back into an alias of an interface colour).
  it('the stage constants do not follow the interface colours', () => {
    expect(palette.STAGE_BACKGROUND).not.toBe(palette.VIEW_BACKGROUND);
    expect(palette.GRID_LINE).not.toBe(palette.BORDER);
    expect(palette.GRID_CENTRE_LINE).not.toBe(palette.CONTROL_BORDER);
  });
});

describe('index.html and the view files agree with the palette', () => {
  it('finds the view files', () => {
    expect(Object.keys(viewFiles).length).toBeGreaterThan(15);
  });

  const rootBlock = (): string => {
    const rootMatch = /:root\s*\{([^}]*)\}/.exec(indexHtml);
    return rootMatch === null ? '' : (rootMatch[1] ?? '');
  };

  it('the :root colour variables in index.html equal the palette constants', () => {
    const variables: ReadonlyArray<readonly [string, string]> = [
      ['--page-bg', palette.PAGE_BACKGROUND],
      ['--panel-bg', palette.PANEL_BACKGROUND],
      ['--view-bg', palette.VIEW_BACKGROUND],
      ['--control-bg', palette.CONTROL_BACKGROUND],
      ['--border', palette.BORDER],
      ['--control-border', palette.CONTROL_BORDER],
      ['--text', palette.TEXT],
      ['--text-muted', palette.TEXT_MUTED],
      ['--accent', palette.ACCENT],
      ['--accent-text', palette.ACCENT_TEXT],
      ['--on-accent', palette.TEXT_ON_ACCENT],
      ['--focus', palette.FOCUS_RING],
      ['--warning', palette.WARNING],
    ];
    const block = rootBlock();
    const problems: string[] = [];
    if (block === '') problems.push(':root block: not found');
    for (const [name, expected] of variables) {
      const found = new RegExp(`${name}\\s*:\\s*(#[0-9a-fA-F]{6})(?![0-9a-zA-Z_-])`).exec(block);
      if (found === null || found[1] === undefined) {
        problems.push(`${name}: not found`);
      } else if (found[1].toLowerCase() !== expected.toLowerCase()) {
        problems.push(`${name}: index.html ${found[1].toLowerCase()}, palette ${expected.toLowerCase()}`);
      }
    }
    expect(problems, problems.join('; ')).toEqual([]);
  });

  it('the accent gradient is 145deg with the three stops in order at 0, 55 and 100 percent', () => {
    const found =
      /--accent-gradient\s*:\s*linear-gradient\(\s*145deg\s*,\s*(#[0-9a-fA-F]{6})\s+0%\s*,\s*(#[0-9a-fA-F]{6})\s+55%\s*,\s*(#[0-9a-fA-F]{6})\s+100%\s*\)/.exec(
        rootBlock(),
      );
    expect(found, '--accent-gradient is missing or not in the form linear-gradient(145deg, a 0%, b 55%, c 100%)').not.toBeNull();
    const stops = [found?.[1], found?.[2], found?.[3]].map((s) => (s ?? '').toLowerCase());
    expect(stops).toEqual([ACCENT_GRADIENT_START, ACCENT_GRADIENT_MID, ACCENT_GRADIENT_END]);
  });

  it('the CSS-only variables have the values of the brief', () => {
    const table: ReadonlyArray<readonly [string, string]> = [
      ['--selected-tint', 'color-mix(in srgb, var(--accent) 18%, var(--panel-bg))'],
      ['--caption-bg', 'color-mix(in srgb, var(--page-bg) 88%, transparent)'],
      ['--glow', '0 6px 16px rgba(255,122,20,.30), inset 0 1px 0 rgba(255,255,255,.35)'],
    ];
    const block = rootBlock();
    const problems: string[] = [];
    for (const [name, expected] of table) {
      const found = new RegExp(`${name}\\s*:\\s*([^;]*);`).exec(block);
      if (found === null || found[1] === undefined) {
        problems.push(`${name}: not found`);
      } else if (found[1].trim() !== expected) {
        problems.push(`${name}: index.html "${found[1].trim()}", expected "${expected}"`);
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
      // palette.ts holds the colours; car-profile.ts (task 36.4.9a) holds the car's colours as data.
      if (name === 'palette.ts' || name === 'car-profile.ts') continue;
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

// ---- task 36.4.8 (design R8): the five 3D views take their colours from the palette ---------------------------------
// The old colours are written out here by hand (they were the LEGACY_* exports). Once the views are moved, nothing may
// bring them back: not a view file, not the page, and not a palette export. The stray-colour test above is not changed.
//
// Source lines these tests should catch: put 0x20242a back in main-view.ts; leave the old road colour in
// subject-view.ts; keep a LEGACY_* export in palette.ts; keep an old boxes car colour (task 36.4.9c).
describe('the stage colours (task 36.4.8)', () => {
  const OLD_COLOURS = ['20242a', '8a93a0', '4a515c', '2ee6c4', '14171b', 'f2f2f2', 'e8e8e8', '3a3f47', 'd8d8d8'] as const;

  const viewSource = (file: string): string => {
    const found = Object.entries(viewFiles).find(([path]) => (path.split('/').pop() ?? path) === file);
    if (found === undefined) throw new Error(`no view file ${file}`);
    return found[1];
  };

  it('palette.ts has no LEGACY_ export any more', () => {
    const legacy = Object.keys(palette).filter((name) => name.startsWith('LEGACY_'));
    expect(legacy, `still exported: ${legacy.join(', ')}`).toEqual([]);
  });

  it('the old boxes car exports are gone (task 36.4.9c); the overview marker colours and the Spark colours stay', () => {
    const names = Object.keys(palette);
    for (const gone of ['CAR_BODY', 'CAR_CABIN', 'CAR_WHEEL', 'CAR_FRONT_BAR']) {
      expect(names, `${gone} is still exported`).not.toContain(gone);
    }
    expect(palette.CAR_MARKER).toBe('#f2f2f1');
    expect(palette.SPARK_BODY).toBe('#ff8a4d');
  });

  it('none of the old boxes car colours (c0392b, 34495e, 111111, f1c40f) is written in index.html or any view file', () => {
    const found: string[] = [];
    const sources: Array<readonly [string, string]> = [['index.html', indexHtml]];
    for (const [path, text] of Object.entries(viewFiles)) sources.push([path.split('/').pop() ?? path, text]);
    for (const [name, text] of sources) {
      for (const colour of ['c0392b', '34495e', '111111', 'f1c40f']) {
        if (new RegExp(`(?:#|0x)${colour}(?![0-9a-zA-Z_-])`, 'i').test(text)) found.push(`${name}: ${colour}`);
      }
    }
    expect(found, `old car colours still written: ${found.join(', ')}`).toEqual([]);
  });

  it('none of the old stage colours is written in index.html or in any view file', () => {
    const found: string[] = [];
    const sources: Array<readonly [string, string]> = [['index.html', indexHtml]];
    for (const [path, text] of Object.entries(viewFiles)) sources.push([path.split('/').pop() ?? path, text]);
    for (const [name, text] of sources) {
      for (const colour of OLD_COLOURS) {
        if (new RegExp(`(?:#|0x)${colour}(?![0-9a-zA-Z_-])`, 'i').test(text)) found.push(`${name}: ${colour}`);
      }
    }
    expect(found, `old colours still written: ${found.join(', ')}`).toEqual([]);
  });

  // [file, the palette names it must use, a pattern it must not contain]
  const USERS: Array<[string, string[], RegExp]> = [
    ['main-view.ts', ['STAGE_BACKGROUND_HEX', 'GRID_LINE_HEX', 'GRID_CENTRE_LINE_HEX'], /0x[0-9a-fA-F]{6}/],
    ['coverage-grid.ts', ['STAGE_BACKGROUND_HEX', 'GRID_LINE_HEX', 'GRID_CENTRE_LINE_HEX'], /0x[0-9a-fA-F]{6}/],
    ['shot-strip.ts', ['STAGE_BACKGROUND_HEX', 'GRID_LINE_HEX', 'GRID_CENTRE_LINE_HEX'], /0x[0-9a-fA-F]{6}/],
    ['stage-overview.ts', ['STAGE_BACKGROUND_HEX'], /0x[0-9a-fA-F]{6}/],
    // The road only: the car's own colours stay as literals until task 36.4.9c.
    ['subject-view.ts', ['ROAD_HEX', 'ROAD_CENTRE_LINE_HEX'], /ROAD(?:_LINE)?_COLOUR\s*=\s*0x/],
  ];

  it.each(USERS)('%s takes its stage colours from the palette', (file, names, forbidden) => {
    const text = viewSource(file);
    for (const name of names) expect(text, `${file} does not use ${name}`).toContain(name);
    expect(text, `${file} still writes a colour of its own`).not.toMatch(forbidden);
  });
});
