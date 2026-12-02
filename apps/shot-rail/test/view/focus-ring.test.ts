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
