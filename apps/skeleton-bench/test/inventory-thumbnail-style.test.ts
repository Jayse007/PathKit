import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';

// Task 25.6, Requirement 15.2: the Inventory thumbnails are shown 40 px high, width auto, centred, 6 px under them.
// The test reads index.html as text, the same way test/palette-contrast.test.ts does.

describe('Inventory thumbnail style', () => {
  it('index.html has the .card svg rule with the exact values', () => {
    const match = /\.card svg\s*\{([^}]*)\}/.exec(indexHtml);
    if (match === null) throw new Error('index.html check: the ".card svg" rule was not found');
    const body = match[1]!.replace(/\s+/g, ' ').trim();
    expect(body).toBe('display: block; height: 40px; width: auto; max-width: 100%; margin: 0 auto 6px;');
  });

  it('there is only one .card svg rule', () => {
    expect(indexHtml.match(/\.card svg\s*\{/g)?.length).toBe(1);
  });
});
