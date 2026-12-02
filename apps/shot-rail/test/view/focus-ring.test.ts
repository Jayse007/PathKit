/// <reference types="vite/client" />
// Stylesheet check (task 48.2): focus ring present, never removed, nothing clips it, severity shown as text.
//
// Source lines these tests should catch:
//   - delete the :focus-visible rule from index.html;
//   - add outline: none to a view file;
//   - add overflow: hidden to a view file;
//   - remove the severity text from the label (label.textContent = row.severityLabel in motion-check.ts).
import { describe, expect, it } from 'vitest';
import { describeFinding } from '../../src/logic/findings.js';
import type { Finding } from '../../src/logic/pathkit.js';
import { PILL_WIDTH_PX } from '../../src/view/timeline-rules.js';
import indexHtml from '../../index.html?raw';

const viewFiles = import.meta.glob('../../src/view/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

// Removes /* ... */ blocks, <!-- ... --> blocks and // line comments. A '//' right after ':' (a URL) is kept.
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<!:)\/\/[^\n]*/g, '');
}

function baseName(path: string): string {
  return path.split('/').pop() ?? path;
}

// Every source to check, comments removed: index.html first, then each view file.
function strippedSources(): Array<readonly [string, string]> {
  const sources: Array<readonly [string, string]> = [['index.html', stripComments(indexHtml)]];
  for (const [path, text] of Object.entries(viewFiles)) sources.push([baseName(path), stripComments(text)]);
  return sources;
}

function hits(patterns: readonly RegExp[]): string[] {
  const found: string[] = [];
  for (const [name, text] of strippedSources()) {
    for (const pattern of patterns) {
      for (const m of text.matchAll(pattern)) found.push(`${name}: ${m[0]}`);
    }
  }
  return found;
}

describe('stripComments', () => {
  it('removes block comments and line comments', () => {
    expect(stripComments('a /* x */ b // y\nc')).toBe('a  b \nc');
  });
});

describe('focus ring', () => {
  it('index.html has a :focus-visible rule with outline of at least 2px solid var(--focus)', () => {
    const rule = /:focus-visible\s*\{([^}]*)\}/.exec(stripComments(indexHtml));
    expect(rule, 'no :focus-visible rule in index.html').not.toBeNull();
    const outline = /outline\s*:\s*(\d+(?:\.\d+)?)px\s+solid\s+var\(--focus\)/.exec(rule?.[1] ?? '');
    expect(outline, 'the :focus-visible rule has no "outline: <n>px solid var(--focus)"').not.toBeNull();
    expect(Number(outline?.[1])).toBeGreaterThanOrEqual(2);
  });

  it('no file removes the outline', () => {
    const found = hits([
      /outline\s*:\s*(?:none|0)(?![\w.%-])/gi,
      /outline-style\s*:\s*none/gi,
      /\boutline\s*=\s*(?:'(?:none|0|)'|"(?:none|0|)"|`(?:none|0|)`)/g,
      /\boutlineStyle\s*=\s*(?:'none'|"none"|`none`)/g,
    ]);
    expect(found, `outline removed: ${found.join('; ')}`).toEqual([]);
  });

  it('no file hides overflow', () => {
    const found = hits([
      /overflow(?:-x|-y)?\s*:\s*hidden/gi,
      /\boverflow(?:X|Y)?\s*=\s*(?:'hidden'|"hidden"|`hidden`)/g,
    ]);
    expect(found, `overflow hidden: ${found.join('; ')}`).toEqual([]);
  });
});

describe('the page shell', () => {
  // Task 36.4.2c fix: plain "justify-content: center" on the #app grid cuts off the left rail in a window narrower
  // than the three columns, and the cut-off part cannot be scrolled to. "safe center" starts at the left edge then.
  // Task 36.4.3b fix: the camera chip name "cam-2" wrapped onto two lines in its 37 px button. nowrap keeps it on
  // one line (not overflow: hidden, which would clip the focus ring).
  it('.cam-select does not wrap the camera name', () => {
    const rule = /\.cam-select\s*\{([^}]*)\}/.exec(stripComments(indexHtml));
    expect(rule, 'no .cam-select rule in index.html').not.toBeNull();
    expect(rule?.[1] ?? '').toMatch(/white-space\s*:\s*nowrap/);
  });

  it('#app does not use plain "justify-content: center"', () => {
    const rule = /#app\s*\{([^}]*)\}/.exec(stripComments(indexHtml));
    expect(rule, 'no #app rule in index.html').not.toBeNull();
    const body = rule?.[1] ?? '';
    expect(body).toMatch(/justify-content\s*:\s*safe\s+center/);
    expect(body).not.toMatch(/justify-content\s*:\s*center/);
  });
});

describe('the dock (task 36.4.4)', () => {
  const html = (): string => stripComments(indexHtml);

  it('Capture and About are real <button> elements with the ids the code uses', () => {
    expect(html()).toMatch(/<button[^>]*\bid="capture-button"[^>]*>/);
    expect(html()).toMatch(/<button[^>]*\bid="about-button"[^>]*>/);
    // About still opens a dialog (capture.ts and about-panel.ts keep their listeners).
    expect(html()).toMatch(/<button[^>]*\bid="about-button"[^>]*\baria-haspopup="dialog"/);
  });

  it('each dock button has an accessible name of its own and a decorative icon', () => {
    expect(html()).toMatch(/<button[^>]*\bid="capture-button"[^>]*\baria-label="Capture"/);
    expect(html()).toMatch(/<button[^>]*\bid="about-button"[^>]*\baria-label="About"/);
    // Each button holds one svg, hidden from assistive technology.
    // The dock holds only spans and buttons, so its first closing </div> ends it.
    const dock = /<div id="dock"[\s\S]*?<\/div>/.exec(html());
    expect(dock, 'no #dock in index.html').not.toBeNull();
    const svgs = (dock?.[0] ?? '').match(/<svg\b[^>]*>/g) ?? [];
    expect(svgs.length).toBe(2);
    for (const svg of svgs) expect(svg).toContain('aria-hidden="true"');
  });

  it('the dock discs are 44 px circles and the two buttons are 22 px apart', () => {
    const disc = /\.dock-disc\s*\{([^}]*)\}/.exec(html());
    expect(disc, 'no .dock-disc rule').not.toBeNull();
    expect(disc?.[1] ?? '').toMatch(/width\s*:\s*44px/);
    expect(disc?.[1] ?? '').toMatch(/height\s*:\s*44px/);
    expect(disc?.[1] ?? '').toMatch(/border-radius\s*:\s*50%/);
    const dock = /#dock\s*\{([^}]*)\}/.exec(html());
    expect(dock, 'no #dock rule').not.toBeNull();
    expect(dock?.[1] ?? '').toMatch(/gap\s*:\s*22px/);
  });
});

describe('the Timeline (task 36.4.5b)', () => {
  const css = (): string => stripComments(indexHtml);
  const timelineSource = (): string =>
    stripComments(Object.entries(viewFiles).find(([path]) => baseName(path) === 'timeline.ts')?.[1] ?? '');

  /** Every CSS rule whose selector names the Timeline: [selector, body]. */
  const timelineRules = (): Array<readonly [string, string]> => {
    const rules: Array<readonly [string, string]> = [];
    for (const m of css().matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const selector = (m[1] ?? '').trim();
      if (/\.tl-|#timeline/.test(selector)) rules.push([selector, m[2] ?? '']);
    }
    return rules;
  };
  const ruleBody = (selector: string): string => {
    const found = timelineRules().find(([s]) => s === selector);
    if (found === undefined) throw new Error(`no ${selector} rule in index.html`);
    return found[1];
  };

  it('no Timeline rule sets overflow, so nothing clips a focus ring or the playhead dot', () => {
    const found = timelineRules().filter(([, body]) => /overflow/.test(body)).map(([s]) => s);
    expect(found, `overflow in: ${found.join(', ')}`).toEqual([]);
  });

  it('the pill is as wide as PILL_WIDTH_PX, so the pure rules and the page agree', () => {
    expect(ruleBody('.tl-pill')).toMatch(new RegExp(`(?<![-\\w])width\\s*:\\s*${PILL_WIDTH_PX}px`));
  });

  it('the buttons are round: step buttons 34 px, the play button 46 px', () => {
    expect(ruleBody('.tl-step')).toMatch(/width\s*:\s*34px/);
    expect(ruleBody('.tl-step')).toMatch(/height\s*:\s*34px/);
    expect(ruleBody('.tl-step')).toMatch(/border-radius\s*:\s*50%/);
    expect(ruleBody('.tl-play')).toMatch(/width\s*:\s*46px/);
    expect(ruleBody('.tl-play')).toMatch(/height\s*:\s*46px/);
    expect(ruleBody('.tl-play')).toMatch(/border-radius\s*:\s*50%/);
  });

  it('the scrub input is drawn plain, never invisible with opacity or display, so its focus ring shows', () => {
    const body = ruleBody('.tl-scrub');
    expect(body).toMatch(/appearance\s*:\s*none/);
    expect(body).not.toMatch(/opacity\s*:\s*0(?![.\d])/);
    expect(body).not.toMatch(/display\s*:\s*none/);
    expect(body).not.toMatch(/visibility\s*:\s*hidden/);
  });

  it('the finding diamonds use the warning token', () => {
    expect(ruleBody('.tl-diamond')).toMatch(/var\(--warning\)/);
  });

  it('timeline.ts uses the pure rules and the icon names, and no longer the old counter text', () => {
    const source = timelineSource();
    for (const name of ['iconButtonText', 'buildTimeTexts', 'rulerTicks', 'rulerLabelVisible', 'rulerLabelWidthPx', 'pillCentre']) {
      expect(source, `timeline.ts does not use ${name}`).toContain(name);
    }
    expect(source).not.toContain('buildFrameCounterTexts');
  });
});

describe('the filmstrip (task 36.4.5c)', () => {
  const css = (): string => stripComments(indexHtml);
  const source = (file: string): string =>
    stripComments(Object.entries(viewFiles).find(([path]) => baseName(path) === file)?.[1] ?? '');
  const ruleBody = (selector: string): string => {
    for (const m of css().matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if ((m[1] ?? '').trim() === selector) return m[2] ?? '';
    }
    throw new Error(`no ${selector} rule in index.html`);
  };

  it('the pictures are six columns with a 2 px gap', () => {
    expect(ruleBody('.tl-pictures')).toMatch(/grid-template-columns\s*:\s*repeat\(\s*6\s*,/);
    expect(ruleBody('.tl-pictures')).toMatch(/gap\s*:\s*2px/);
  });

  it('only the first and last picture have rounded outer corners (radius 10)', () => {
    expect(ruleBody('.tl-picture:first-child')).toMatch(/border-radius\s*:\s*10px 0 0 10px/);
    expect(ruleBody('.tl-picture:last-child')).toMatch(/border-radius\s*:\s*0 10px 10px 0/);
    expect(ruleBody('.tl-picture:first-child canvas')).toMatch(/border-radius\s*:\s*10px 0 0 10px/);
    expect(ruleBody('.tl-picture:last-child canvas')).toMatch(/border-radius\s*:\s*0 10px 10px 0/);
  });

  it('each picture shows its canvas with object-fit: cover', () => {
    expect(ruleBody('.tl-picture canvas')).toMatch(/object-fit\s*:\s*cover/);
  });

  it('the frame chip is the caption colour with a 4 px radius', () => {
    expect(ruleBody('.tl-chip')).toMatch(/var\(--caption-bg\)/);
    expect(ruleBody('.tl-chip')).toMatch(/border-radius\s*:\s*4px/);
  });

  it('the scrub slider takes no pointer events, so a click reaches the picture under it (the keyboard still reaches it)', () => {
    expect(ruleBody('.tl-scrub')).toMatch(/pointer-events\s*:\s*none/);
  });

  it('the hover guide is a 1 px dashed line in the text colour and an outlined pill (page fill, strong border)', () => {
    const line = ruleBody('.tl-hover-line');
    expect(line).toMatch(/1px dashed var\(--text\)/);
    const pill = ruleBody('.tl-hover-pill');
    expect(pill).toMatch(/var\(--page-bg\)/);
    expect(pill).toMatch(/1px solid var\(--control-border\)/);
    expect(pill).toMatch(/border-radius\s*:\s*999px/);
    expect(pill).toMatch(new RegExp(`(?<![-\\w])width\\s*:\\s*${PILL_WIDTH_PX}px`));
  });

  it('the old Shot strip section is gone from the page: the pictures live inside the Timeline', () => {
    expect(css()).not.toContain('id="strip-section"');
    expect(css()).not.toContain('Shot strip</h2>');
    expect(source('timeline.ts')).toContain("'strip'"); // the container id main.ts looks up
  });

  it('shot-strip.ts sizes its pictures with coverRenderSize and writes the chip with stripChipText', () => {
    const shotStrip = source('shot-strip.ts');
    expect(shotStrip).toContain('coverRenderSize');
    expect(shotStrip).toContain('stripChipText');
    expect(shotStrip).toContain('ResizeObserver');
  });

  it('timeline.ts scrubs with the pure frameAtPosition and dragExceedsThreshold, and captures the pointer only in a drag', () => {
    const timeline = source('timeline.ts');
    expect(timeline).toContain('frameAtPosition');
    expect(timeline).toContain('dragExceedsThreshold');
    expect(timeline).toContain('setPointerCapture');
    expect(timeline).toContain('pointerleave');
  });
});

describe('the Status_Block and the Motion_Check_Button (task 36.4.6b)', () => {
  const css = (): string => stripComments(indexHtml);
  const source = (file: string): string =>
    stripComments(Object.entries(viewFiles).find(([path]) => baseName(path) === file)?.[1] ?? '');
  const ruleBody = (selector: string): string => {
    for (const m of css().matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if ((m[1] ?? '').trim() === selector) return m[2] ?? '';
    }
    throw new Error(`no ${selector} rule in index.html`);
  };

  it('nothing around the button or its popover sets overflow, so the popover (above the button) is never clipped', () => {
    // The status block, its two lines and the box that holds the button have no overflow rule at all.
    for (const selector of ['#status-block', '#status-line', '#motion-check-box']) {
      expect(ruleBody(selector), `${selector} sets overflow`).not.toMatch(/overflow/);
    }
  });

  it('the Hint line is one line with an ellipsis, using overflow-x: clip (never hidden)', () => {
    const body = ruleBody('#hint-line');
    expect(body).toMatch(/white-space\s*:\s*nowrap/);
    expect(body).toMatch(/text-overflow\s*:\s*ellipsis/);
    expect(body).toMatch(/overflow-x\s*:\s*clip/);
  });

  it('the button is 28 px high with a radius of 8 and a warning border when it has findings', () => {
    expect(ruleBody('.mc-button')).toMatch(/height\s*:\s*28px/);
    expect(ruleBody('.mc-button')).toMatch(/border-radius\s*:\s*8px/);
    expect(ruleBody('.mc-button.is-warning')).toMatch(/border-color\s*:\s*var\(--warning\)/);
    expect(ruleBody('.mc-diamond')).toMatch(/var\(--warning\)/);
  });

  it('the popover is 360 wide and at most 220 high, scrolls inside itself, and opens above the button', () => {
    const body = ruleBody('.mc-popover');
    expect(body).toMatch(/position\s*:\s*absolute/);
    expect(body).toMatch(/(?<![-\w])width\s*:\s*360px/);
    expect(body).toMatch(/max-height\s*:\s*220px/);
    expect(body).toMatch(/overflow-y\s*:\s*auto/);
    expect(body).toMatch(/bottom\s*:\s*calc\(100% \+ 6px\)/);
    expect(body).toMatch(/right\s*:\s*0/);
    expect(ruleBody('.mc-popover[hidden]')).toMatch(/display\s*:\s*none/);
  });

  it('a warning finding is marked in the warning colour and its severity is text (Requirement 9.5)', () => {
    expect(ruleBody('.mc-severity.is-warning')).toMatch(/var\(--warning\)/);
    expect(source('motion-check.ts')).toContain('label.textContent = row.severityLabel');
  });

  it('motion-check.ts builds the button from the pure rules, with aria-expanded and aria-controls, and no live list', () => {
    const motionCheck = source('motion-check.ts');
    for (const name of ['motionCheckButtonState', 'buildMotionCheckRows', 'aria-expanded', 'aria-controls', "'Escape'", 'pointerdown', 'focusout']) {
      expect(motionCheck, `motion-check.ts does not use ${name}`).toContain(name);
    }
    expect(motionCheck).not.toContain('aria-live');
  });

  it('Esc is caught in the capture phase and stopped, so the first-time hint does not also close on it', () => {
    const motionCheck = source('motion-check.ts');
    expect(motionCheck).toMatch(/addEventListener\(\s*'keydown'[\s\S]*?true\s*\)/);
    expect(motionCheck).toContain('stopPropagation');
    expect(motionCheck).toContain('preventDefault');
  });

  it('layout.ts copies the title into the Hint line on hover as well as on focus', () => {
    const layout = source('layout.ts');
    expect(layout).toContain('pointerover');
    expect(layout).toContain('pointerout');
    expect(layout).toContain('focusin');
  });

  it('the page has the Status_Block with a Status line, a Hint line and the box for the button', () => {
    expect(css()).toContain('id="status-block"');
    expect(css()).toContain('id="motion-check-box"');
    expect(css()).toContain('id="term-hint"');
  });
});

describe('the Readout and the About notes (task 36.4.6c)', () => {
  const css = (): string => stripComments(indexHtml);
  const source = (file: string): string =>
    stripComments(Object.entries(viewFiles).find(([path]) => baseName(path) === file)?.[1] ?? '');
  const ruleBody = (selector: string): string => {
    for (const m of css().matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if ((m[1] ?? '').trim() === selector) return m[2] ?? '';
    }
    throw new Error(`no ${selector} rule in index.html`);
  };

  it('the Readout panel is 150 px high and sets no overflow, so nothing clips the focus ring of a value', () => {
    const body = ruleBody('#readout-column');
    expect(body).toMatch(/flex\s*:\s*0 0 150px/);
    expect(body).not.toMatch(/overflow/);
  });

  it('each row is a flex row with a muted label at the left and the value at the right', () => {
    expect(ruleBody('.ro-row')).toMatch(/display\s*:\s*flex/);
    expect(ruleBody('.ro-row')).toMatch(/justify-content\s*:\s*space-between/);
    expect(ruleBody('.ro-row')).not.toMatch(/overflow/);
    expect(ruleBody('.ro-label')).toMatch(/color\s*:\s*var\(--text-muted\)/);
  });

  it('four rows of 20 px with a 4 px gap fit the 150 px panel (the 96 px left after the panel and its header)', () => {
    // 150 - 26 (padding 12 + 12 and the 1 px borders) - 28 (the header: 20 high and 8 below) = 96; 4 x 20 + 3 x 4 = 92.
    expect(ruleBody('.ro-row')).toMatch(/height\s*:\s*20px/);
    expect(ruleBody('.ro-list')).toMatch(/gap\s*:\s*4px/);
    expect(4 * 20 + 3 * 4).toBeLessThanOrEqual(150 - 26 - 28);
  });

  it('readout.ts builds the four rows from the pure row texts and keeps each value focusable', () => {
    const readout = source('readout.ts');
    for (const name of ['angleRowText', 'framingRowText', 'fieldOfViewRowTooltip', 'angleRowTooltip', 'framingRowTooltip', 'tabIndex = 0']) {
      expect(readout, `readout.ts does not use ${name}`).toContain(name);
    }
  });

  it('readout.ts shows no note, no source, no cut-off sentence, no More button and no live region', () => {
    const readout = source('readout.ts');
    for (const name of ['ANGLE_NOTES', 'CUTOFF_NOTE', 'sourceLine', 'noteBox', 'More', 'aria-live']) {
      expect(readout, `readout.ts still has ${name}`).not.toContain(name);
    }
  });

  it('the page uses no outside stylesheet, font, image or script', () => {
    const page = css();
    expect(page).not.toContain('@import');
    expect(page).not.toContain('url(');
    expect(page).not.toMatch(/<link\b/);
    expect(page).not.toMatch(/<img\b/);
    expect(page).not.toMatch(/src="https?:/);
  });
});

describe('the Camera views tiles (task 36.4.7a)', () => {
  const css = (): string => stripComments(indexHtml);
  const source = (file: string): string =>
    stripComments(Object.entries(viewFiles).find(([path]) => baseName(path) === file)?.[1] ?? '');
  const ruleBody = (selector: string): string => {
    for (const m of css().matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if ((m[1] ?? '').trim() === selector) return m[2] ?? '';
    }
    throw new Error(`no ${selector} rule in index.html`);
  };

  it('the panel and the grid set no overflow, so nothing clips the focus ring of a tile', () => {
    expect(ruleBody('#camera-views-panel')).not.toMatch(/overflow/);
    expect(ruleBody('#grid')).not.toMatch(/overflow/);
  });

  it('the grid is two columns of 72 px rows with a 6 px gap', () => {
    const body = ruleBody('#grid');
    expect(body).toMatch(/display\s*:\s*grid/);
    expect(body).toMatch(/grid-template-columns\s*:\s*repeat\(\s*2\s*,\s*minmax\(0,\s*1fr\)\s*\)/);
    expect(body).toMatch(/grid-auto-rows\s*:\s*72px/);
    expect(body).toMatch(/gap\s*:\s*6px/);
  });

  it('the panel is 283 px high: 26 (padding and borders) + 28 (the header) + 229 (the grid)', () => {
    expect(ruleBody('#camera-views-panel')).toMatch(/flex\s*:\s*0 0 auto/);
    expect(ruleBody('#camera-views-panel h2')).toMatch(/line-height\s*:\s*20px/);
    expect(ruleBody('#grid')).toMatch(/(?<![-\w])height\s*:\s*229px/);
    expect(26 + 28 + 229).toBe(283);
    // Three rows of 72 px and two gaps of 6 px fit the 229 px grid box.
    expect(3 * 72 + 2 * 6).toBeLessThanOrEqual(229);
  });

  it('a tile is 72 px high with radius 8 and a 1 px line border; the main tile has a 2 px accent border', () => {
    const tile = ruleBody('.cg-tile');
    expect(tile).toMatch(/height\s*:\s*72px/);
    expect(tile).toMatch(/border-radius\s*:\s*8px/);
    expect(tile).toMatch(/border\s*:\s*1px solid var\(--border\)/);
    expect(ruleBody('.cg-tile.is-main')).toMatch(/border\s*:\s*2px solid var\(--accent\)/);
  });

  it('no tile rule sets overflow', () => {
    for (const selector of ['.cg-tile', '.cg-tile.is-main', '.cg-canvas', '.cg-caption', '.cg-badge', '.cg-add', '.cg-empty']) {
      expect(ruleBody(selector), `${selector} sets overflow`).not.toMatch(/overflow/);
    }
  });

  it('the picture fills the tile with object-fit: cover', () => {
    expect(ruleBody('.cg-canvas')).toMatch(/object-fit\s*:\s*cover/);
  });

  it('the caption is the caption colour; on the main tile it is the selected tint at weight 700', () => {
    expect(ruleBody('.cg-caption')).toMatch(/var\(--caption-bg\)/);
    const main = ruleBody('.cg-tile.is-main .cg-caption');
    expect(main).toMatch(/var\(--selected-tint\)/);
    expect(main).toMatch(/font-weight\s*:\s*700/);
  });

  it('the Main badge is the gradient with the on-accent text, 12 px, 700, radius 4', () => {
    const badge = ruleBody('.cg-badge');
    expect(badge).toMatch(/var\(--accent-gradient\)/);
    expect(badge).toMatch(/var\(--on-accent\)/);
    expect(badge).toMatch(/font-size\s*:\s*12px/);
    expect(badge).toMatch(/font-weight\s*:\s*700/);
    expect(badge).toMatch(/border-radius\s*:\s*4px/);
    expect(ruleBody('.cg-badge[hidden]')).toMatch(/display\s*:\s*none/);
  });

  it('the Add tile has a dashed strong border and the empty slots a dashed line border', () => {
    expect(ruleBody('.cg-add')).toMatch(/1px dashed var\(--control-border\)/);
    expect(ruleBody('.cg-empty')).toMatch(/1px dashed var\(--border\)/);
  });

  it('coverage-grid.ts uses the pure tile rules and the cover size, and writes no colour of its own for the tiles', () => {
    const grid = source('coverage-grid.ts');
    for (const name of ['tileSlots', 'tileAriaLabel', 'tileTitle', 'coverRenderSize', 'ResizeObserver']) {
      expect(grid, `coverage-grid.ts does not use ${name}`).toContain(name);
    }
    for (const name of ['TILE_BORDER', 'CAPTION_BACKGROUND', 'CAPTION_TEXT_COLOUR', 'style.border']) {
      expect(grid, `coverage-grid.ts still has ${name}`).not.toContain(name);
    }
    expect(grid).not.toMatch(/'#[0-9a-fA-F]{6}'/);
  });

  it('every tile and the Add tile are real buttons that Tab reaches; the empty slots are hidden from assistive technology', () => {
    const grid = source('coverage-grid.ts');
    expect(grid).toContain("document.createElement('button')");
    expect(grid).toContain("'aria-hidden'");
    expect(grid).not.toContain('tabIndex');
    expect(grid).not.toContain('tabindex');
  });

  it('the page still has the grid and its Move-mode message', () => {
    expect(css()).toContain('id="grid"');
    expect(css()).toContain('id="grid-move-message"');
  });
});

describe('severity is shown as text', () => {
  const finding = (severity: Finding['severity']): Finding => ({
    frame: 3,
    entityId: 'cam-1',
    severity,
    code: 'test-unknown-code',
    message: 'A test message',
  });

  it('a warning finding gives the text Warning', () => {
    expect(describeFinding(finding('warning')).severityText).toBe('Warning');
  });

  it('an info finding gives the text Note', () => {
    expect(describeFinding(finding('info')).severityText).toBe('Note');
  });

  it('motion-check.ts writes the severity label into textContent', () => {
    const source = Object.entries(viewFiles).find(([path]) => baseName(path) === 'motion-check.ts')?.[1] ?? '';
    expect(stripComments(source)).toContain('label.textContent = row.severityLabel');
  });
});
