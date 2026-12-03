import { describe, expect, it } from 'vitest';
import { CONTRAST_MIN, GRAPHIC_CONTRAST_MIN } from '../src/constants.js';
import { contrastRatio } from '../src/logic/contrast.js';
import { CHROME_PALETTE } from '../src/render/chrome-palette.js';
import { CLEAN_FILLS, LOOK_PALETTES } from '../src/render/looks.js';
import indexHtml from '../index.html?raw';

// Design Property 17. Requirements 17.3, 17.4, 17.8, 22.1, 22.2, 22.10.
// The page chrome is the same indigo palette in both Looks. Only the Stage background and the Part materials change with the Look.

const P = CHROME_PALETTE;
const XRAY = LOOK_PALETTES.X_Ray_Skeleton;
const CLEAN = LOOK_PALETTES.Clean_Engineering;

interface Pair {
  readonly name: string;
  readonly a: string;
  readonly b: string;
  readonly min: number;
}

function buildPairs(): Pair[] {
  const pairs: Pair[] = [
    // Text (4.5 to 1).
    { name: 'text on panel', a: P.text, b: P.panel, min: CONTRAST_MIN },
    { name: 'muted on panel', a: P.muted, b: P.panel, min: CONTRAST_MIN },
    { name: 'muted on control', a: P.muted, b: P.control, min: CONTRAST_MIN },
    { name: 'muted on hover', a: P.muted, b: P.hover, min: CONTRAST_MIN },
    { name: 'text on hover', a: P.text, b: P.hover, min: CONTRAST_MIN },
    { name: 'onAccent on accent', a: P.onAccent, b: P.accent, min: CONTRAST_MIN },
    // Control boundaries and other interface graphics (3 to 1, WCAG 1.4.11).
    { name: 'controlBorder on panel', a: P.controlBorder, b: P.panel, min: GRAPHIC_CONTRAST_MIN },
    { name: 'accent on panel', a: P.accent, b: P.panel, min: GRAPHIC_CONTRAST_MIN },
    { name: 'pick on panel', a: P.pick, b: P.panel, min: GRAPHIC_CONTRAST_MIN },
    { name: 'warning on panel', a: P.warning, b: P.panel, min: GRAPHIC_CONTRAST_MIN },
    { name: 'focusRing on panel', a: P.focusRing, b: P.panel, min: GRAPHIC_CONTRAST_MIN },
  ];
  // Stage, X_Ray_Skeleton: edges and the accent carry the shape. The translucent fill does not (see build notes).
  pairs.push({ name: 'X_Ray edge on Stage background', a: XRAY.edge as string, b: XRAY.background, min: CONTRAST_MIN });
  pairs.push({ name: 'X_Ray accent on Stage background', a: XRAY.accent, b: XRAY.background, min: CONTRAST_MIN });
  // Stage, Clean_Engineering: solid Part fills and the accent are graphical objects (3 to 1).
  CLEAN_FILLS.forEach((fill, i) => {
    pairs.push({ name: `Clean fill ${i} on Stage background`, a: fill, b: CLEAN.background, min: GRAPHIC_CONTRAST_MIN });
  });
  pairs.push({ name: 'Clean accent on Stage background', a: CLEAN.accent, b: CLEAN.background, min: GRAPHIC_CONTRAST_MIN });
  return pairs;
}

describe('palette contrast', () => {
  it('every text, interface and Stage pair meets its minimum', () => {
    const pairs = buildPairs();
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i]!;
      const ratio = contrastRatio(p.a, p.b);
      if (ratio < p.min) {
        throw new Error(`palette contrast: pair ${i} "${p.name}" (${p.a} on ${p.b}) is ${ratio.toFixed(3)}, below ${p.min}`);
      }
    }
    // 11 chrome pairs, 2 X_Ray Stage pairs, 3 Clean fills and the Clean accent.
    expect(pairs.length).toBe(17);
  });

  it('matches hand-computed ratios for chosen pairs', () => {
    expect(Math.abs(contrastRatio(P.text, P.bg) - 16.3)).toBeLessThan(0.6);
    expect(Math.abs(contrastRatio(P.muted, P.panel) - 8.2)).toBeLessThan(0.5);
    expect(Math.abs(contrastRatio(P.controlBorder, P.panel) - 3.35)).toBeLessThan(0.2);
    expect(Math.abs(contrastRatio(XRAY.edge as string, XRAY.background) - 11.1)).toBeLessThan(0.3);
    expect(Math.abs(contrastRatio(CLEAN_FILLS[0], CLEAN.background) - 3.16)).toBeLessThan(0.1);
  });

  it('the chrome palette holds the approved values', () => {
    expect({ ...P }).toEqual({
      bg: '#0e1120',
      panel: '#151a2d',
      panelOpen: '#1b2136',
      control: '#232a44',
      hover: '#2c3558',
      line: '#303958',
      controlBorder: '#5f6c98',
      text: '#eceffa',
      muted: '#a8b2d0',
      accent: '#5cc8f0',
      onAccent: '#04202e',
      pick: '#ff8a1f',
      warning: '#f4b53c',
      focusRing: '#eceffa',
    });
  });

  it('the chrome colours in index.html equal CHROME_PALETTE', () => {
    const cssVars: readonly (readonly [string, string])[] = [
      ['--bg', P.bg],
      ['--panel', P.panel],
      ['--panel-open', P.panelOpen],
      ['--control', P.control],
      ['--hover', P.hover],
      ['--line', P.line],
      ['--control-border', P.controlBorder],
      ['--text', P.text],
      ['--muted', P.muted],
      ['--accent', P.accent],
      ['--on-accent', P.onAccent],
      ['--pick', P.pick],
      ['--warning', P.warning],
      ['--focus', P.focusRing],
    ];
    for (let i = 0; i < cssVars.length; i++) {
      const [name, expected] = cssVars[i]!;
      const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(indexHtml);
      if (m === null) throw new Error(`index.html check: variable ${name} (index ${i}) not found`);
      if (m[1]!.toLowerCase() !== expected) {
        throw new Error(`index.html check: ${name} (index ${i}) is ${m[1]}, palette says ${expected}`);
      }
    }
  });

  it('index.html has no hex colour outside the :root variables', () => {
    const rootEnd = indexHtml.indexOf('}');
    const rest = indexHtml.slice(rootEnd);
    const found = rest.match(/#[0-9a-fA-F]{3,6}\b/g);
    if (found !== null) throw new Error(`index.html check: hex colour outside :root: ${found.join(', ')}`);
  });

  it('index.html sets the focus ring and the disabled look from the spec', () => {
    expect(indexHtml).toContain('outline: 3px solid var(--focus)');
    expect(indexHtml).toContain('outline-offset: 2px');
    expect(indexHtml).toContain('opacity: 0.4');
    expect(indexHtml).toContain('border-style: dashed');
    expect(indexHtml).toContain('cursor: not-allowed');
    expect(indexHtml).not.toMatch(/overflow:\s*hidden/);
  });
});
