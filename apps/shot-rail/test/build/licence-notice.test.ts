/// <reference types="vite/client" />
// The Three.js licence notice (build setting). Three.js is MIT-licensed, and the MIT licence requires its copyright and
// permission notice to be kept in copies of the software. Vite's minifier drops "@license" comments unless it is told to
// keep them, so both apps that bundle Three.js (Shot Rail and Skeleton Bench) set esbuild.legalComments to 'eof' in their
// vite.config.ts, which puts the notice at the end of the built JavaScript file.
//
// This test reads the two vite.config.ts files and the two THIRD_PARTY.md files as text, so it checks the setting and the note
// without running a build. It does not look at the built file: that is a manual check.
//
// Source lines it should catch: delete the esbuild line from either vite.config.ts; change 'eof' to 'none' or 'inline'
// (inline keeps the comment in the middle of the bundle, where it is lost with a change of code splitting); leave the setting
// only in a comment; delete the note from a THIRD_PARTY.md.
//
// The files are found with import.meta.glob (as the other source checks do), and Skeleton Bench is read from outside this
// folder (apps/skeleton-bench). Existing tests are not touched.
import { describe, expect, it } from 'vitest';

type Files = Record<string, string>;

const configs = import.meta.glob(['../../vite.config.*', '../../../skeleton-bench/vite.config.*'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Files;

const notes = import.meta.glob(['../../THIRD_PARTY.md', '../../../skeleton-bench/THIRD_PARTY.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Files;

const packages = import.meta.glob(['../../package.json', '../../../skeleton-bench/package.json'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Files;

// Removes /* ... */ blocks and // line comments, so a setting that is only written in a comment does not count.
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g, '');
}

const APPS = ['shot-rail', 'skeleton-bench'] as const;

function fileOf(files: Files, app: (typeof APPS)[number]): string {
  const found = Object.entries(files).find(([path]) => (app === 'skeleton-bench') === path.includes('skeleton-bench'));
  if (found === undefined) throw new Error(`no file found for ${app}`);
  return found[1];
}

/** True when the config sets esbuild: { legalComments: 'eof' } in code (not in a comment). */
function keepsLicenceAtEnd(config: string): boolean {
  return /esbuild\s*:\s*\{[^}]*\blegalComments\s*:\s*'eof'/.test(stripComments(config));
}

describe('keepsLicenceAtEnd (the check itself)', () => {
  it('accepts the setting and rejects other values, a missing setting and a setting written only in a comment', () => {
    expect(keepsLicenceAtEnd("export default defineConfig({ esbuild: { legalComments: 'eof' } });")).toBe(true);
    expect(keepsLicenceAtEnd("export default defineConfig({\n  esbuild: {\n    legalComments: 'eof',\n  },\n});")).toBe(true);
    expect(keepsLicenceAtEnd("export default defineConfig({ esbuild: { legalComments: 'none' } });")).toBe(false);
    expect(keepsLicenceAtEnd("export default defineConfig({ esbuild: { legalComments: 'inline' } });")).toBe(false);
    expect(keepsLicenceAtEnd('export default defineConfig({ base: "/x/" });')).toBe(false);
    expect(keepsLicenceAtEnd("// esbuild: { legalComments: 'eof' }\nexport default defineConfig({});")).toBe(false);
    expect(keepsLicenceAtEnd("/* esbuild: { legalComments: 'eof' } */ export default defineConfig({});")).toBe(false);
  });
});

describe('the Three.js licence notice stays in the built bundle', () => {
  it('finds the vite.config.ts of both apps that bundle Three.js', () => {
    expect(Object.keys(configs).length).toBe(2);
    for (const app of APPS) expect(fileOf(configs, app), app).toContain('defineConfig');
  });

  it.each(APPS)("%s: vite.config.ts sets esbuild.legalComments to 'eof' (in code, not only in a comment)", (app) => {
    expect(keepsLicenceAtEnd(fileOf(configs, app))).toBe(true);
  });

  it.each(APPS)('%s: package.json still pins three to 0.187.0 and has no other runtime dependency', (app) => {
    const pkg = JSON.parse(fileOf(packages, app)) as { dependencies?: Record<string, string> };
    expect(pkg.dependencies?.['three']).toBe('0.187.0');
    expect(Object.keys(pkg.dependencies ?? {})).toEqual(['three']);
  });

  it.each(APPS)('%s: THIRD_PARTY.md lists three as MIT and says the built files keep its notice', (app) => {
    const note = fileOf(notes, app);
    expect(note).toContain('| three | 0.187.0 | MIT |');
    expect(note).toContain('The built JavaScript files keep the Three.js licence notice at their end');
  });
});
