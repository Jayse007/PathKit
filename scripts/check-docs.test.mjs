// Tests for scripts/check-docs.mjs. Run from the repository root:
//   node --test scripts/check-docs.test.mjs
// Expected values are written by hand. The fixtures are small made-up texts, so the tests do not depend on the real
// documents (the real check is `node scripts/check-docs.mjs`). Package names in the fixtures are the real npm names the
// check reads (three, vite), because the check reads them from backticks in a table.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOC_FILES,
  FORBIDDEN_WORDS,
  LOCK_FILES,
  checkPackages,
  forbiddenWordFindings,
  lockVersions,
  parseThirdPartyTables,
  runDocsChecker,
} from './check-docs.mjs';

// A root THIRD_PARTY.md in miniature: two package tables, a totals table that must be ignored, and prose.
const THIRD_PARTY = [
  '# Third-party software and materials',
  '',
  'Some prose with `three` in it, and a pipe | in the middle.',
  '',
  '## Ships inside a built app',
  '',
  '| Package | Version | Licence | Where | Use |',
  '| --- | --- | --- | --- | --- |',
  '| `three` | 0.187.0 | MIT | Shot Rail, Skeleton Bench | draws the 3D views |',
  '',
  '## Build-time and test-time tools',
  '',
  '| Package | Version | Licence | Where | Use |',
  '| --- | --- | --- | --- | --- |',
  '| `vite` | 7.3.8 | MIT | Shot Rail, Skeleton Bench (also in the PathKit lock, as a dependency of Vitest) | build |',
  '| `@types/three` | 0.187.0 | MIT | Shot Rail | type definitions |',
  '',
  '## Totals from a clean install',
  '',
  '| Install | Packages | Licences |',
  '| --- | --- | --- |',
  '| PathKit (`packages/pathkit`) | 52 | 48 MIT, 2 ISC |',
  '',
].join('\n');

// A lock file in miniature: the root entry "" and the given packages. `entries` is { name: version }.
function lock(entries) {
  const packages = { '': { name: 'fixture', version: '0.0.0' } };
  for (const [name, version] of Object.entries(entries)) packages[`node_modules/${name}`] = { version };
  return JSON.stringify({ name: 'fixture', lockfileVersion: 3, packages });
}

const GOOD_LOCKS = {
  PathKit: lock({ vite: '7.3.8' }),
  'Shot Rail': lock({ three: '0.187.0', vite: '7.3.8', '@types/three': '0.187.0' }),
  'Skeleton Bench': lock({ three: '0.187.0', vite: '7.3.8' }),
};

// The files of a clean fixture repository, in the form the loader returns: { docs: { path: text }, locks: { place: text } }.
function cleanRepository() {
  const docs = {};
  for (const file of DOC_FILES) docs[file] = `# ${file}\n\nPlain text.\n`;
  docs['THIRD_PARTY.md'] = THIRD_PARTY;
  return { docs, locks: { ...GOOD_LOCKS } };
}

test('D1 the forbidden words are the four of the brief, in this order', () => {
  assert.deepEqual(FORBIDDEN_WORDS, ['mediapipe', 'webcam', 'landmark', 'hand gesture']);
});

test('D2 the documents read are the six README and THIRD_PARTY files, and the locks are the three install folders', () => {
  assert.deepEqual(DOC_FILES, [
    'README.md',
    'THIRD_PARTY.md',
    'apps/shot-rail/README.md',
    'apps/shot-rail/THIRD_PARTY.md',
    'apps/skeleton-bench/README.md',
    'apps/skeleton-bench/THIRD_PARTY.md',
  ]);
  assert.deepEqual(LOCK_FILES, {
    PathKit: 'packages/pathkit/package-lock.json',
    'Shot Rail': 'apps/shot-rail/package-lock.json',
    'Skeleton Bench': 'apps/skeleton-bench/package-lock.json',
  });
});

test('D3 forbiddenWordFindings finds each word in any letter case, and names the file', () => {
  assert.deepEqual(forbiddenWordFindings('README.md', 'It uses MediaPipe.'), [
    { file: 'README.md', word: 'mediapipe' },
  ]);
  assert.deepEqual(forbiddenWordFindings('a.md', 'A WEBCAM is used'), [{ file: 'a.md', word: 'webcam' }]);
  assert.deepEqual(forbiddenWordFindings('a.md', 'Landmarks on the hand'), [{ file: 'a.md', word: 'landmark' }]);
  assert.deepEqual(forbiddenWordFindings('a.md', 'a Hand Gesture here'), [{ file: 'a.md', word: 'hand gesture' }]);
});

test('D3 a gap of several spaces or a line break between "hand" and "gesture" still counts', () => {
  assert.deepEqual(forbiddenWordFindings('a.md', 'hand   gesture'), [{ file: 'a.md', word: 'hand gesture' }]);
  assert.deepEqual(forbiddenWordFindings('a.md', 'hand\ngesture'), [{ file: 'a.md', word: 'hand gesture' }]);
});

test('D3 several words give several findings, in the order of the list, one for each word', () => {
  const found = forbiddenWordFindings('a.md', 'webcam, webcam and mediapipe');
  assert.deepEqual(found, [
    { file: 'a.md', word: 'mediapipe' },
    { file: 'a.md', word: 'webcam' },
  ]);
});

test('D3 a clean text, and words that only look alike, give no finding', () => {
  assert.deepEqual(forbiddenWordFindings('a.md', 'Shot Rail plans camera shots. The hand drew a gesture.'), []);
  assert.deepEqual(forbiddenWordFindings('a.md', ''), []);
  assert.deepEqual(forbiddenWordFindings('a.md', 'handgesture'), []);
});

test('D4 parseThirdPartyTables reads the rows of the two package tables and nothing else', () => {
  assert.deepEqual(parseThirdPartyTables(THIRD_PARTY), [
    { name: 'three', version: '0.187.0', where: 'Shot Rail, Skeleton Bench' },
    {
      name: 'vite',
      version: '7.3.8',
      where: 'Shot Rail, Skeleton Bench (also in the PathKit lock, as a dependency of Vitest)',
    },
    { name: '@types/three', version: '0.187.0', where: 'Shot Rail' },
  ]);
});

test('D4 a header, a separator, a totals row and a prose line with a pipe are not rows', () => {
  const text = [
    '| Package | Version | Licence | Where | Use |',
    '| --- | --- | --- | --- | --- |',
    '| PathKit (`packages/pathkit`) | 52 | 48 MIT | x | y |',
    'Text with `three` | 0.187.0 | MIT | Shot Rail | z',
  ].join('\n');
  assert.deepEqual(parseThirdPartyTables(text), []);
});

test('D4 a row needs a name in backticks and a version that starts with three numbers; a range is not a version', () => {
  const text = ['| `alpha` | ^4.0.0 | MIT | PathKit | x |', '| alpha | 1.2.3 | MIT | PathKit | x |', '| `beta` | 1.2.3 | MIT | PathKit | x |'].join('\n');
  assert.deepEqual(parseThirdPartyTables(text), [{ name: 'beta', version: '1.2.3', where: 'PathKit' }]);
});

test('D5 lockVersions reads names and versions, scoped names too, and skips the root entry', () => {
  const versions = lockVersions(lock({ three: '0.187.0', '@types/three': '0.187.0' }));
  assert.deepEqual([...versions.keys()].sort(), ['@types/three', 'three']);
  assert.deepEqual([...(versions.get('three') ?? [])], ['0.187.0']);
  assert.deepEqual([...(versions.get('@types/three') ?? [])], ['0.187.0']);
});

test('D5 a nested copy is read by its own name, and a name with two versions keeps both', () => {
  const text = JSON.stringify({
    packages: {
      '': {},
      'node_modules/alpha': { version: '1.0.0' },
      'node_modules/beta/node_modules/alpha': { version: '2.0.0' },
    },
  });
  assert.deepEqual([...(lockVersions(text).get('alpha') ?? [])].sort(), ['1.0.0', '2.0.0']);
});

test('D5 lockVersions throws an Error that says the lock file cannot be read when the text is not JSON or has no packages', () => {
  assert.throws(() => lockVersions('not json'), /cannot read/);
  assert.throws(() => lockVersions('{}'), /no "packages"/);
});

test('D6 checkPackages: every package in its lock with the stated version gives no finding', () => {
  assert.deepEqual(checkPackages(parseThirdPartyTables(THIRD_PARTY), GOOD_LOCKS), []);
});

test('D6 a version that differs is a finding that names the package, the stated version, what the lock has and the lock file', () => {
  const locks = { ...GOOD_LOCKS, 'Shot Rail': lock({ three: '0.186.0', vite: '7.3.8', '@types/three': '0.187.0' }) };
  assert.deepEqual(checkPackages(parseThirdPartyTables(THIRD_PARTY), locks), [
    'three 0.187.0: the lock file apps/shot-rail/package-lock.json has 0.186.0',
  ]);
});

test('D6 a package that is missing from a lock is a finding', () => {
  const locks = { ...GOOD_LOCKS, 'Skeleton Bench': lock({ vite: '7.3.8' }) };
  assert.deepEqual(checkPackages(parseThirdPartyTables(THIRD_PARTY), locks), [
    'three 0.187.0: not in the lock file apps/skeleton-bench/package-lock.json',
  ]);
});

test('D6 a row that names several places is checked in each place, and an extra place in brackets counts', () => {
  const locks = { ...GOOD_LOCKS, PathKit: lock({}) }; // vite is listed with "PathKit" in its Where cell
  assert.deepEqual(checkPackages(parseThirdPartyTables(THIRD_PARTY), locks), [
    'vite 7.3.8: not in the lock file packages/pathkit/package-lock.json',
  ]);
});

test('D6 a row with no known place, and a table with no rows, are findings (so a change of format cannot pass quietly)', () => {
  const rows = [{ name: 'alpha', version: '1.0.0', where: 'Somewhere' }];
  assert.deepEqual(checkPackages(rows, GOOD_LOCKS), ['alpha 1.0.0: the Where cell names no known place (PathKit, Shot Rail, Skeleton Bench)']);
  assert.deepEqual(checkPackages([], GOOD_LOCKS), ['no package rows were found in THIRD_PARTY.md']);
});

test('D6 a lock that cannot be read is one finding for that lock, not a crash', () => {
  const locks = { ...GOOD_LOCKS, PathKit: 'not json' };
  const found = checkPackages(parseThirdPartyTables(THIRD_PARTY), locks);
  assert.equal(found.length, 1);
  assert.match(found[0], /packages\/pathkit\/package-lock\.json/);
  assert.match(found[0], /cannot read/);
});

test('D7 runDocsChecker: a clean repository gives one OK line and exit code 0', () => {
  const result = runDocsChecker(() => cleanRepository());
  assert.equal(result.code, 0);
  assert.equal(result.text, 'docs-check: OK, 3 packages checked in 6 documents.');
});

test('D7 a version that differs and a forbidden word together give both findings, a header line and exit code 1', () => {
  const repo = cleanRepository();
  repo.locks['Skeleton Bench'] = lock({ three: '0.100.0', vite: '7.3.8' });
  repo.docs['README.md'] = 'Hand tracking with a webcam.';
  const result = runDocsChecker(() => repo);
  assert.equal(result.code, 1);
  assert.equal(
    result.text,
    [
      'docs-check: 2 findings.',
      '  - three 0.187.0: the lock file apps/skeleton-bench/package-lock.json has 0.100.0',
      '  - README.md contains "webcam"',
    ].join('\n'),
  );
});

test('D7 every document is read for the forbidden words, THIRD_PARTY.md and the app files too', () => {
  const repo = cleanRepository();
  repo.docs['apps/shot-rail/THIRD_PARTY.md'] = 'uses mediapipe';
  repo.docs['apps/skeleton-bench/README.md'] = 'Landmark detection';
  const result = runDocsChecker(() => repo);
  assert.equal(result.code, 1);
  assert.match(result.text, /apps\/shot-rail\/THIRD_PARTY\.md contains "mediapipe"/);
  assert.match(result.text, /apps\/skeleton-bench\/README\.md contains "landmark"/);
});

test('D7 a missing document is a finding that names it', () => {
  const repo = cleanRepository();
  delete repo.docs['apps/shot-rail/README.md'];
  const result = runDocsChecker(() => repo);
  assert.equal(result.code, 1);
  assert.match(result.text, /apps\/shot-rail\/README\.md: the file is missing/);
});

test('D7 the loader failing is one line and exit code 1, never an exception', () => {
  const result = runDocsChecker(() => {
    throw new Error('disk on fire');
  });
  assert.equal(result.code, 1);
  assert.equal(result.text, 'docs-check: could not read the documents: disk on fire');
});

test('D8 the check does not change what it reads', () => {
  const repo = cleanRepository();
  const before = JSON.stringify(repo);
  runDocsChecker(() => repo);
  assert.equal(JSON.stringify(repo), before);
});
