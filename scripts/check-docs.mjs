// check-docs.mjs
// Checks that the written documents of the repository are true, from the files alone:
//   1. every package named in the two package tables of the root THIRD_PARTY.md exists, with the stated version, in the
//      package-lock.json of every place its "Where" cell names (PathKit, Shot Rail, Skeleton Bench);
//   2. no README.md or THIRD_PARTY.md contains "mediapipe", "webcam", "landmark" or "hand gesture" (any letter case).
// It only reads files: it never changes one, uses no network and reads no standard input. It is NOT part of setup.bat,
// setup.sh or scripts/setup.mjs, so a failing document check cannot stop anyone's setup. Run it from the repository root:
//   node scripts/check-docs.mjs
// Its tests: node --test scripts/check-docs.test.mjs
//
// Limits, because the checks are text matches:
//  - The root THIRD_PARTY.md rows are found by their shape: five cells, the first a name in backticks and the second one
//    exact version ("1.2.3"). A row in another shape is not read. A table with no readable row at all is a finding, so a
//    change of format cannot pass quietly.
//  - The "Where" cell is searched for the three place names. Text in brackets that names a place counts as a place.
//  - A word is found anywhere in a file, inside a longer word too ("landmarks"). "hand gesture" allows any white space
//    between the two words.
//  - Only the versions are checked, not the licences, the totals or the prose.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Paths below the repository root, with forward slashes (joined with node:path when a file is read).
export const DOC_FILES = [
  'README.md',
  'THIRD_PARTY.md',
  'apps/shot-rail/README.md',
  'apps/shot-rail/THIRD_PARTY.md',
  'apps/skeleton-bench/README.md',
  'apps/skeleton-bench/THIRD_PARTY.md',
];
// Read for the forbidden words when they exist; a missing one is not a finding.
export const OPTIONAL_DOC_FILES = ['packages/pathkit/README.md', 'packages/pathkit/THIRD_PARTY.md'];
// The place names a "Where" cell can use, and the lock file of each.
export const LOCK_FILES = {
  PathKit: 'packages/pathkit/package-lock.json',
  'Shot Rail': 'apps/shot-rail/package-lock.json',
  'Skeleton Bench': 'apps/skeleton-bench/package-lock.json',
};
export const FORBIDDEN_WORDS = ['mediapipe', 'webcam', 'landmark', 'hand gesture'];

const THIRD_PARTY_FILE = 'THIRD_PARTY.md';
const PLACES = Object.keys(LOCK_FILES);
const NAME_CELL = /^`([^`]+)`$/;
const VERSION_CELL = /^\d+\.\d+\.\d+$/;
const MIN_CELLS = 5; // Package, Version, Licence, Where, Use

// Escapes a string for use inside a regular expression.
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// One finding for each forbidden word that `text` contains (any letter case), in the order of FORBIDDEN_WORDS.
// A space in a word stands for any white space, so "hand gesture" also matches "hand   gesture" and a line break.
export function forbiddenWordFindings(file, text) {
  const found = [];
  for (const word of FORBIDDEN_WORDS) {
    const pattern = new RegExp(word.split(' ').map(escapeRegExp).join('\\s+'), 'i');
    if (pattern.test(text)) found.push({ file, word });
  }
  return found;
}

// The rows of the package tables of THIRD_PARTY.md as { name, version, where }. A row has at least five cells, a name in
// backticks first and one exact version second. Header rows, separator rows, the totals table and prose are not rows.
export function parseThirdPartyTables(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) continue;
    const cells = trimmed.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.length < MIN_CELLS) continue;
    const name = NAME_CELL.exec(cells[0]);
    if (name === null || !VERSION_CELL.test(cells[1])) continue;
    rows.push({ name: name[1], version: cells[1], where: cells[3] });
  }
  return rows;
}

// The packages of one package-lock.json as a Map from package name to the Set of versions the lock holds.
// A package key is "node_modules/<name>", or a nested "node_modules/a/node_modules/<name>": the name is what follows the
// last "node_modules/". The root entry "" is skipped. Throws an Error that says the lock cannot be read.
export function lockVersions(lockText) {
  let data;
  try {
    data = JSON.parse(lockText);
  } catch {
    throw new Error('cannot read the lock file (it is not valid JSON)');
  }
  const packages = data === null || typeof data !== 'object' ? undefined : data.packages;
  if (packages === undefined || packages === null || typeof packages !== 'object') {
    throw new Error('cannot read the lock file (it has no "packages" object)');
  }
  const marker = 'node_modules/';
  const versions = new Map();
  for (const [key, entry] of Object.entries(packages)) {
    const at = key.lastIndexOf(marker);
    if (at < 0 || entry === null || typeof entry !== 'object' || typeof entry.version !== 'string') continue;
    const name = key.slice(at + marker.length);
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(entry.version);
  }
  return versions;
}

// The findings (text lines) for the rows of THIRD_PARTY.md against the lock files. `locks` maps a place name to the text of
// its lock file (a missing key means the file is missing).
export function checkPackages(rows, locks) {
  if (rows.length === 0) return ['no package rows were found in THIRD_PARTY.md'];
  const findings = [];
  const parsed = new Map(); // place -> Map of versions, or null when the lock cannot be read (already reported)
  const versionsOf = (place) => {
    if (parsed.has(place)) return parsed.get(place);
    const file = LOCK_FILES[place];
    let result = null;
    if (locks[place] === undefined) {
      findings.push(`${file}: the lock file is missing`);
    } else {
      try {
        result = lockVersions(locks[place]);
      } catch (error) {
        findings.push(`${file}: ${error.message}`);
      }
    }
    parsed.set(place, result);
    return result;
  };

  for (const row of rows) {
    const places = PLACES.filter((place) => row.where.includes(place));
    if (places.length === 0) {
      findings.push(`${row.name} ${row.version}: the Where cell names no known place (${PLACES.join(', ')})`);
      continue;
    }
    for (const place of places) {
      const versions = versionsOf(place);
      if (versions === null) continue;
      const file = LOCK_FILES[place];
      const held = versions.get(row.name);
      if (held === undefined) {
        findings.push(`${row.name} ${row.version}: not in the lock file ${file}`);
      } else if (!held.has(row.version)) {
        findings.push(`${row.name} ${row.version}: the lock file ${file} has ${[...held].sort().join(', ')}`);
      }
    }
  }
  return findings;
}

// Reads the real files. A missing document or lock is left out of the result (the check reports it); any other read error
// throws. Returns { docs: { path: text }, locks: { place: text } }. The root comes from this file's location.
export function readRepository() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const readOrUndefined = (relative) => {
    try {
      return readFileSync(path.join(root, ...relative.split('/')), 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') return undefined;
      throw error;
    }
  };
  const docs = {};
  for (const file of [...DOC_FILES, ...OPTIONAL_DOC_FILES]) {
    const text = readOrUndefined(file);
    if (text !== undefined) docs[file] = text;
  }
  const locks = {};
  for (const place of PLACES) {
    const text = readOrUndefined(LOCK_FILES[place]);
    if (text !== undefined) locks[place] = text;
  }
  return { docs, locks };
}

// Runs the whole check on what `load` returns. Never throws: a failure to read becomes one line and exit code 1.
export function runDocsChecker(load = readRepository) {
  let repository;
  try {
    repository = load();
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    return { text: `docs-check: could not read the documents: ${message}`, code: 1 };
  }

  const findings = [];
  const thirdParty = repository.docs[THIRD_PARTY_FILE];
  const rows = thirdParty === undefined ? [] : parseThirdPartyTables(thirdParty);
  if (thirdParty !== undefined) findings.push(...checkPackages(rows, repository.locks));

  const read = [...DOC_FILES, ...OPTIONAL_DOC_FILES.filter((file) => repository.docs[file] !== undefined)];
  let documents = 0;
  for (const file of read) {
    const text = repository.docs[file];
    if (text === undefined) {
      findings.push(`${file}: the file is missing`);
      continue;
    }
    documents++;
    for (const found of forbiddenWordFindings(file, text)) findings.push(`${found.file} contains "${found.word}"`);
  }

  if (findings.length === 0) {
    return { text: `docs-check: OK, ${rows.length} packages checked in ${documents} documents.`, code: 0 };
  }
  const header = findings.length === 1 ? 'docs-check: 1 finding.' : `docs-check: ${findings.length} findings.`;
  return { text: [header, ...findings.map((line) => `  - ${line}`)].join('\n'), code: 1 };
}

// When run as `node scripts/check-docs.mjs`: print the report and set the exit code.
const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const result = runDocsChecker();
  console.log(result.text);
  process.exitCode = result.code;
}
