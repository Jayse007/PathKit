/// <reference types="vite/client" />
// About_Panel text tests (task 42.2). Every expected value is a hand-written literal. The only value read from
// outside the source is apps/shot-rail/package.json (imported as raw text), for the version check.
//
// Source lines these tests should catch:
// - dropping or reordering a limit line in ABOUT_LIMIT_LINES (the count test and the key-phrase rows);
// - changing the sensor text so it no longer says "36 mm" (the sensor row);
// - a package version drifting from package.json without an About update (the package.json rows);
// - removing either approved wording edit of 28 November 2026: "baked (worked out ahead of time)" in the scenes
//   line, or "docs/sources.md in the project's repository" in the sources line (the approved-wording tests).
//
// Note on imports: '../../package.json?raw' is a Vite raw-text import, not a TypeScript module, so it keeps its
// own extension and does not end in .js. The relative TS import below ends in .js as the project rules require.

import { describe, expect, it } from 'vitest';
import pkgText from '../../package.json?raw';
import sourcesText from '../../docs/sources.md?raw';
import { ANGLE_NOTES } from '../../src/logic/term-text.js';
import type { TermLine } from '../../src/logic/term-text.js';
import { FRAME_RATE } from '../../src/logic/constants.js';
import {
  ABOUT_ANGLES_TEXT,
  ABOUT_LABELS_TEXT,
  ABOUT_LENS_TEXT,
  ABOUT_LIMIT_LINES,
  ABOUT_NOTE_LINES,
  ABOUT_PLANNING_TEXT,
  ABOUT_RAIL_TEXT,
  ABOUT_SCENES_TEXT,
  ABOUT_SECTIONS,
  ABOUT_SOURCES_TEXT,
  ABOUT_SUBJECT_TEXT,
  ABOUT_WHEELS_TEXT,
  SOURCE_NAMES,
  THIRD_PARTY_ROWS,
  aboutFullText,
  noteSourcesText,
  thirdPartyLine,
} from '../../src/view/about-panel-rules.js';
import type { ThirdPartyRow } from '../../src/view/about-panel-rules.js';

interface PackageJson {
  readonly dependencies?: Record<string, string>;
  readonly devDependencies?: Record<string, string>;
}

const pkg = JSON.parse(pkgText) as PackageJson;

describe('About_Panel limit lines', () => {
  // Seven since 3 December 2026: the six statements of the requirements and the wheels line, which the User approved.
  it('has exactly seven limit lines', () => {
    expect(ABOUT_LIMIT_LINES.length).toBe(7);
  });

  it.each([
    [0, 'stand-in'],
    [1, 'world axes'],
    [2, 'one path per scene'],
    [3, '36 mm'],
    [4, 'rough planning'],
    [5, 'fixed rail'],
    [6, 'wheels turn'],
  ])('limit line %i contains "%s"', (index, phrase) => {
    expect(ABOUT_LIMIT_LINES[index]).toContain(phrase);
  });

  it('the wheels line is exactly the line the User approved on 3 December 2026, and it is the last line of the list', () => {
    const approved =
      'The wheels turn by the distance the car has travelled, drawn 30 times a second, so at some speeds they can look slow or turn backwards.';
    expect(ABOUT_WHEELS_TEXT).toBe(approved);
    expect(ABOUT_LIMIT_LINES[ABOUT_LIMIT_LINES.length - 1]).toBe(approved);
    expect(ABOUT_LIMIT_LINES.filter((line) => line === approved).length).toBe(1);
  });

  it('"30 times a second" is the frame rate of the app', () => {
    expect(FRAME_RATE).toBe(30);
    expect(ABOUT_WHEELS_TEXT).toContain(`${FRAME_RATE} times a second`);
  });

  it('the six earlier lines stay first, in their order, and the panel shows the wheels line last in the first section', () => {
    expect(ABOUT_LIMIT_LINES.slice(0, 6)).toEqual([
      ABOUT_SUBJECT_TEXT,
      ABOUT_ANGLES_TEXT,
      ABOUT_SCENES_TEXT,
      ABOUT_LENS_TEXT,
      ABOUT_PLANNING_TEXT,
      ABOUT_RAIL_TEXT,
    ]);
    const limits = ABOUT_SECTIONS.find((s) => s.id === 'about-limits');
    expect(limits?.heading).toBe('What this app does not do');
    const lines = limits?.lines ?? [];
    expect(lines[lines.length - 1]).toBe(ABOUT_WHEELS_TEXT);
    expect(aboutFullText()).toContain('The wheels turn by the distance');
  });
});

describe('About_Panel approved wording (28 November 2026)', () => {
  it('the scenes line explains "baked"', () => {
    expect(ABOUT_SCENES_TEXT).toContain('baked (worked out ahead of time)');
  });

  it('the sources line names the project repository', () => {
    expect(ABOUT_SOURCES_TEXT).toContain("docs/sources.md in the project's repository");
  });
});

describe('About_Panel third-party list', () => {
  // Compared fields: name, version and licence only (the `use` words are DRAFT text for the User to approve at 42.3, so they are not pinned here).
  it('lists the five packages in order with name, version and licence', () => {
    const fields = THIRD_PARTY_ROWS.map((r) => [r.name, r.version, r.licence]);
    expect(fields).toEqual([
      ['three', '0.187.0', 'MIT'],
      ['@types/three', '0.187.0', 'MIT'],
      ['Vite', '7.3.8', 'MIT'],
      ['Vitest', '3.2.7', 'MIT'],
      ['TypeScript', '5.9.3', 'Apache-2.0'],
    ]);
  });

  it.each([
    ['three', 'three'],
    ['@types/three', '@types/three'],
    ['Vite', 'vite'],
    ['Vitest', 'vitest'],
    ['TypeScript', 'typescript'],
  ])('version of %s equals the pinned version of "%s" in package.json', (displayName, packageKey) => {
    const row = THIRD_PARTY_ROWS.find((r) => r.name === displayName);
    if (row === undefined) throw new Error(`no THIRD_PARTY_ROWS row named ${displayName}`);
    const pinned = pkg.dependencies?.[packageKey] ?? pkg.devDependencies?.[packageKey];
    if (pinned === undefined) throw new Error(`package.json has no entry for ${packageKey}`);
    expect(pinned).toBe(row.version);
  });

  it('thirdPartyLine formats one row as name version, licence licence: use.', () => {
    const row: ThirdPartyRow = { name: 'three', version: '0.187.0', licence: 'MIT', use: 'draws the 3D views' };
    expect(thirdPartyLine(row)).toBe('three 0.187.0, MIT licence: draws the 3D views.');
  });
});

describe('About_Panel sections', () => {
  it('has the five sections in the shown order', () => {
    const shown = ABOUT_SECTIONS.map((s) => [s.id, s.heading]);
    expect(shown).toEqual([
      ['about-limits', 'What this app does not do'],
      ['about-labels', 'Labels'],
      ['about-sources', 'Facts and sources'],
      ['about-third-party', 'Third-party software'],
      ['about-keys', 'Keys'],
    ]);
  });

  it('has no section with an empty list or an empty line', () => {
    for (const section of ABOUT_SECTIONS) {
      if (section.lines.length === 0) throw new Error(`section ${section.id} has no lines`);
      for (let i = 0; i < section.lines.length; i++) {
        const line = section.lines[i];
        if (line === undefined || line.trim() === '') {
          throw new Error(`section ${section.id} line ${i} is empty or whitespace: ${JSON.stringify(line)}`);
        }
      }
    }
  });
});

// ---- task 36.4.6c (design R7a, Property 22): the "commonly said" notes and their sources ----------------------------
// The expected lines are written out by hand. The source names are the author or publisher names written in
// docs/sources.md (read here as text), so a name cannot drift away from its source.
//
// Source lines these tests should catch: delete a name from SOURCE_NAMES; show the id (for example
// "effects-reid-sanders") instead of the name; drop "Commonly said" from a line; show an overhead note.
describe('About_Panel notes: the source names', () => {
  const usedIds = (): string[] => {
    const ids = new Set<string>();
    for (const note of Object.values(ANGLE_NOTES)) {
      if (note === undefined) continue;
      for (const id of note.sourceIds) ids.add(id);
    }
    return [...ids].sort();
  };

  it('the notes use exactly these three source ids', () => {
    expect(usedIds()).toEqual(['effects-bowen-thompson', 'effects-low-angle', 'effects-reid-sanders']);
  });

  it('the readable names are these (written out by hand)', () => {
    expect(SOURCE_NAMES).toEqual({
      'effects-low-angle': ['Wikipedia, "Low-angle shot"', 'Tamara Perkins'],
      'effects-reid-sanders': ['Darren R. Reid and Brett Sanders'],
      'effects-bowen-thompson': ['Christopher J. Bowen and Roy Thompson'],
    });
  });

  it('every source id used by a note has at least one readable name', () => {
    for (const id of usedIds()) {
      const names = (SOURCE_NAMES as Readonly<Record<string, readonly string[] | undefined>>)[id];
      expect(names, `no readable name for ${id}`).toBeDefined();
      expect((names ?? []).length).toBeGreaterThan(0);
    }
  });

  it('docs/sources.md contains each of those ids', () => {
    for (const id of usedIds()) expect(sourcesText, `sources.md has no ${id}`).toContain(`| ${id} |`);
  });

  it('docs/sources.md contains each readable name, word for word', () => {
    for (const [id, names] of Object.entries(SOURCE_NAMES)) {
      for (const name of names) expect(sourcesText, `${id}: "${name}" is not in sources.md`).toContain(name);
    }
  });

  it('docs/sources.md says the About panel shows the notes, not the Readout', () => {
    expect(sourcesText).toContain('The About panel shows them');
    expect(sourcesText).not.toContain('The Readout shows them');
  });
});

describe('About_Panel notes: noteSourcesText', () => {
  it('names the sources of a note in readable words, in the order of its ids', () => {
    const high = ANGLE_NOTES['high angle'] as TermLine;
    expect(noteSourcesText(high)).toBe(
      'Sources: Christopher J. Bowen and Roy Thompson; Darren R. Reid and Brett Sanders.',
    );
    const low = ANGLE_NOTES['low angle'] as TermLine;
    expect(noteSourcesText(low)).toBe('Sources: Wikipedia, "Low-angle shot"; Tamara Perkins.');
  });

  it('throws an Error that names an id with no readable name', () => {
    const bad: TermLine = { text: 'Commonly said: x.', sourceIds: ['effects-reid-sanders', 'made-up-source'] };
    expect(() => noteSourcesText(bad)).toThrowError(/made-up-source/);
  });

  it('throws for a note with no source at all', () => {
    expect(() => noteSourcesText({ text: 'Commonly said: x.', sourceIds: [] })).toThrowError(/no source/);
  });
});

describe('About_Panel notes: the lines shown', () => {
  it('has one line for each angle label, in the order low, eye level, high, overhead', () => {
    expect(ABOUT_NOTE_LINES).toEqual([
      'Low angle · Commonly said: a low angle can make the subject look powerful. Sources: Wikipedia, "Low-angle shot"; Tamara Perkins.',
      'Eye level · Commonly said: eye level looks neutral. Sources: Darren R. Reid and Brett Sanders.',
      'High angle · Commonly said: a high angle often makes the subject look small or weak. Sources: Christopher J. Bowen and Roy Thompson; Darren R. Reid and Brett Sanders.',
      'Overhead: no note, because no usable source was found.',
    ]);
  });

  it('every note line is marked "Commonly said" and shows no raw source id', () => {
    for (const line of ABOUT_NOTE_LINES.slice(0, 3)) {
      expect(line).toContain('Commonly said');
      for (const id of ['effects-low-angle', 'effects-reid-sanders', 'effects-bowen-thompson']) {
        expect(line).not.toContain(id);
      }
    }
  });

  it('the overhead line is exactly the approved sentence and has no "Commonly said"', () => {
    expect(ABOUT_NOTE_LINES[3]).toBe('Overhead: no note, because no usable source was found.');
  });

  it('the Labels section keeps the cut-off sentence first and then the four note lines', () => {
    const labels = ABOUT_SECTIONS.find((s) => s.id === 'about-labels');
    expect(labels?.lines).toEqual([ABOUT_LABELS_TEXT, ...ABOUT_NOTE_LINES]);
  });

  it('the full About text contains the notes and no source id', () => {
    const text = aboutFullText();
    expect(text).toContain('Commonly said: eye level looks neutral.');
    expect(text).not.toContain('effects-');
  });
});

describe('About_Panel full text', () => {
  it.each([
    ['About Shot Rail'],
    ['What this app does not do'],
    ['Labels'],
    ['Facts and sources'],
    ['Third-party software'],
    ['Keys'],
  ])('contains "%s"', (text) => {
    expect(aboutFullText()).toContain(text);
  });

  it('does not mention the dropped subjects "figure" or "abstract"', () => {
    const lower = aboutFullText().toLowerCase();
    expect(lower).not.toContain('figure');
    expect(lower).not.toContain('abstract');
  });
});
