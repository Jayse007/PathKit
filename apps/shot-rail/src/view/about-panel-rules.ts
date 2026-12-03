// About_Panel rules (task 42.1): the whole About text as named constants, in one place, so a test can check
// it (task 42.2) and the User can read and approve it in one place (task 42.3). Pure data. No DOM, no
// storage, no clock, so a test may import this file. about-panel.ts does the DOM work.
//
// Where each line comes from (the same list is in docs/build-notes.md, task 42.1):
// - the six limit statements follow Requirements 21.1 to 21.5 and 21.8 (tasks.md 42.1), with "the Subject"
//   written as "the car" because the car is the only Subject (User decision, 28 November 2026);
// - the label note is CUTOFF_NOTE from term-text.ts, reused as it stands;
// - the sources line and the third-party list come from THIRD_PARTY.md;
// - All text in this file was approved by the User on 28 November 2026 (task 42.3).

import { SENSOR_WIDTH_MM } from '../logic/constants.js';
import type { AngleLabel } from '../logic/labels.js';
import { ANGLE_NOTES, CUTOFF_NOTE } from '../logic/term-text.js';
import type { TermLine } from '../logic/term-text.js';

/** One block of the About text. `list` shows the lines as a bulleted list, `paragraphs` as paragraphs. */
export interface AboutSection {
  readonly id: string;
  readonly heading: string;
  readonly kind: 'paragraphs' | 'list';
  /** A paragraph shown above a list. Empty string for none. */
  readonly intro: string;
  readonly lines: readonly string[];
}

// ---- Panel furniture (wording approved by the User, 28 November 2026) ----
export const ABOUT_TITLE = 'About Shot Rail';
export const ABOUT_BUTTON_LABEL = 'About';
/** Tooltip of the About button. layout.ts also shows it in the hint line when the button has keyboard focus. */
export const ABOUT_BUTTON_TOOLTIP = 'About this app: what it does not show, and where its facts come from. Key: ?';
export const ABOUT_CLOSE_LABEL = 'Close';

// ---- The six limit statements (Requirements 21.1 to 21.5 and 21.8) ----
/** 21.1, with "the Subject" written as "the car". */
export const ABOUT_SUBJECT_TEXT =
  'The car is a stand-in drawn from shapes. There is no lighting, exposure or depth-of-field simulation.';
/** 21.2. The clause "unless Spike S3 shows otherwise" does not apply: S3 found nothing that changes it. */
export const ABOUT_ANGLES_TEXT =
  "Angles are measured from the world axes and not from the car's heading, so a turning car changes its relation to a fixed-bearing camera.";
/**
 * 21.3. First sentence from the requirement. The recorded outcome of spike S6 is Outcome A (build-notes, task 11.2),
 * so the main camera has no scene of its own. The User approved the first sentence's wording (with "baked (worked
 * out ahead of time)") on 28 November 2026. The last two sentences follow scene-set.ts and main.ts;
 * the User approved this whole line on that date (task 42.3).
 */
export const ABOUT_SCENES_TEXT =
  'PathKit allows one path per scene, so the car and the cameras are baked (worked out ahead of time) in separate scenes. ' +
  'All the cameras share one scene, because a check made while building this app found that one scene gives the same values as separate scenes. ' +
  "That scene has one path, the main camera's rail, so only the main camera can be a push-in or crane shot.";
/** 21.4. The frame used is 36 mm wide and 16:9. */
export const ABOUT_LENS_TEXT = `The lens maths assumes a sensor ${SENSOR_WIDTH_MM} mm wide. Another sensor changes the angles.`;
/** 21.5. */
export const ABOUT_PLANNING_TEXT = 'This app is rough planning. It is not a prediction of real footage.';
/** 21.8. */
export const ABOUT_RAIL_TEXT =
  'Rail cameras (push-in and crane) move along a fixed rail, do not follow the car, and only aim at it.';

/**
 * The wheels (task 36.4.10). The wheel angle is the distance the car has travelled divided by the tyre radius, and the frames are
 * 1 / 30 s apart, so a wheel with five spokes can look slow, still or backwards. The wording was written and approved by the
 * User on 3 December 2026 ("30 times a second" is Frame_Rate, checked in about-panel-rules.test.ts).
 */
export const ABOUT_WHEELS_TEXT =
  'The wheels turn by the distance the car has travelled, drawn 30 times a second, so at some speeds they can look slow or turn backwards.';

/** The six statements of the requirements, in their order, then the wheels line (approved 3 December 2026), last. */
export const ABOUT_LIMIT_LINES: readonly string[] = [
  ABOUT_SUBJECT_TEXT,
  ABOUT_ANGLES_TEXT,
  ABOUT_SCENES_TEXT,
  ABOUT_LENS_TEXT,
  ABOUT_PLANNING_TEXT,
  ABOUT_RAIL_TEXT,
  ABOUT_WHEELS_TEXT,
];

// ---- Labels, sources, third-party software, keys ----
/** The label cut-offs note, reused from term-text.ts so the two places cannot disagree. */
export const ABOUT_LABELS_TEXT = CUTOFF_NOTE;
// ---- The "commonly said" notes (task 36.4.6c, design R7a, Requirements 5.7, 5.8, 21.9) ----
// The notes used to sit in the Readout. The Readout is four rows now, so they are lines of the "Labels" section.
// The wording of the note lines, the "Sources:" prefix and the readable source names was approved by the User on
// 3 December 2026 (task 36.4.6c).

/**
 * The readable name of each source id that a note uses, copied by hand from docs/sources.md (the author or the
 * publisher as written there). A test checks that every name appears in that file, so a name cannot drift.
 * A source with two parts has two names, shown in this order.
 */
export const SOURCE_NAMES = {
  'effects-low-angle': ['Wikipedia, "Low-angle shot"', 'Tamara Perkins'],
  'effects-reid-sanders': ['Darren R. Reid and Brett Sanders'],
  'effects-bowen-thompson': ['Christopher J. Bowen and Roy Thompson'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

const SOURCES_PREFIX = 'Sources: ';
const SOURCE_NAME_SEPARATOR = '; ';
const NOTE_SEPARATOR = ' \u00b7 '; // a middle dot between the angle label and the note, as in the Readout rows

/**
 * "Sources: name; name." for a note, in the order of its source ids. Throws an Error that names an id which has no
 * readable name (so an id is never shown to the User), and one for a note with no source at all.
 */
export function noteSourcesText(note: TermLine): string {
  if (note.sourceIds.length === 0) throw new Error('noteSourcesText: the note has no source ids');
  const names: string[] = [];
  for (const id of note.sourceIds) {
    const found = (SOURCE_NAMES as Readonly<Record<string, readonly string[] | undefined>>)[id];
    if (found === undefined) throw new Error(`noteSourcesText: no readable name for source id "${id}"`);
    names.push(...found);
  }
  return `${SOURCES_PREFIX}${names.join(SOURCE_NAME_SEPARATOR)}.`;
}

/** The angle labels in the order the notes are shown. */
const NOTE_ANGLE_ORDER: readonly AngleLabel[] = ['low angle', 'eye level', 'high angle', 'overhead'];

const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The sentence for an angle label that has no note. Built from the label, so it appears only for such a label. */
const noNoteLine = (label: AngleLabel): string => `${capitalised(label)}: no note, because no usable source was found.`;

/**
 * One line for each angle label: "Low angle · Commonly said: ... Sources: ...", or the no-note sentence for a label
 * with no entry in ANGLE_NOTES (overhead). The note text starts with "Commonly said" (term-text.ts), so a note is
 * never shown as fact (Requirement 5.7). Built once.
 */
export const ABOUT_NOTE_LINES: readonly string[] = NOTE_ANGLE_ORDER.map((label) => {
  const note = ANGLE_NOTES[label];
  if (note === undefined) return noNoteLine(label);
  return `${capitalised(label)}${NOTE_SEPARATOR}${note.text} ${noteSourcesText(note)}`;
});

/** From THIRD_PARTY.md, "Facts and sources". Wording approved by the User, 28 November 2026. */
export const ABOUT_SOURCES_TEXT =
  "The explanation texts paraphrase the pages listed in docs/sources.md in the project's repository. No text, image, font or data from those pages is copied into the app.";
/** Wording approved by the User, 28 November 2026. */
export const ABOUT_THIRD_PARTY_INTRO = 'Shot Rail uses these packages. PathKit, the motion library, is part of this project.';

export interface ThirdPartyRow {
  readonly name: string;
  readonly version: string;
  readonly licence: string;
  /** What the package is used for. Wording approved by the User, 28 November 2026. */
  readonly use: string;
}

/** Name, version and licence from THIRD_PARTY.md (versions as pinned in package.json). */
export const THIRD_PARTY_ROWS: readonly ThirdPartyRow[] = [
  { name: 'three', version: '0.187.0', licence: 'MIT', use: 'draws the 3D views' },
  { name: '@types/three', version: '0.187.0', licence: 'MIT', use: 'type definitions for three (build time only)' },
  { name: 'Vite', version: '7.3.8', licence: 'MIT', use: 'builds the app (build time only)' },
  { name: 'Vitest', version: '3.2.7', licence: 'MIT', use: 'runs the tests (build time only)' },
  { name: 'TypeScript', version: '5.9.3', licence: 'Apache-2.0', use: 'checks and compiles the code (build time only)' },
];

/** One line per third-party package, for the list. */
export function thirdPartyLine(row: ThirdPartyRow): string {
  return `${row.name} ${row.version}, ${row.licence} licence: ${row.use}.`;
}

/** Wording approved by the User, 28 November 2026. The keys are those of key-map.ts ('?') and the dialog's Escape. */
export const ABOUT_KEYS_TEXT = 'Press ? to open this panel. Press Escape to close it.';

export const ABOUT_THIRD_PARTY_LINES: readonly string[] = THIRD_PARTY_ROWS.map(thirdPartyLine);

// ---- Headings (wording approved by the User, 28 November 2026) ----
export const ABOUT_LIMITS_HEADING = 'What this app does not do';
export const ABOUT_LABELS_HEADING = 'Labels';
export const ABOUT_SOURCES_HEADING = 'Facts and sources';
export const ABOUT_THIRD_PARTY_HEADING = 'Third-party software';
export const ABOUT_KEYS_HEADING = 'Keys';

/** The sections in the order they are shown. */
export const ABOUT_SECTIONS: readonly AboutSection[] = [
  { id: 'about-limits', heading: ABOUT_LIMITS_HEADING, kind: 'list', intro: '', lines: ABOUT_LIMIT_LINES },
  { id: 'about-labels', heading: ABOUT_LABELS_HEADING, kind: 'paragraphs', intro: '', lines: [ABOUT_LABELS_TEXT, ...ABOUT_NOTE_LINES] },
  { id: 'about-sources', heading: ABOUT_SOURCES_HEADING, kind: 'paragraphs', intro: '', lines: [ABOUT_SOURCES_TEXT] },
  {
    id: 'about-third-party',
    heading: ABOUT_THIRD_PARTY_HEADING,
    kind: 'list',
    intro: ABOUT_THIRD_PARTY_INTRO,
    lines: ABOUT_THIRD_PARTY_LINES,
  },
  { id: 'about-keys', heading: ABOUT_KEYS_HEADING, kind: 'paragraphs', intro: '', lines: [ABOUT_KEYS_TEXT] },
];

/** Every line of the panel (title, headings and text) joined with newlines, for one-place checks. */
export function aboutFullText(): string {
  const parts: string[] = [ABOUT_TITLE];
  for (const section of ABOUT_SECTIONS) {
    parts.push(section.heading);
    if (section.intro !== '') parts.push(section.intro);
    parts.push(...section.lines);
  }
  return parts.join('\n');
}
