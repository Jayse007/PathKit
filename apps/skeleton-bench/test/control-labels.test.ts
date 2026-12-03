import { describe, expect, it } from 'vitest';
import { CONTROL_LABELS } from '../src/ui/layout.js';

// Requirements 10.6 and 21.2: the label texts of the Control_Bar. layout.ts builds DOM only inside createLayout,
// so importing the constant needs no browser.

describe('CONTROL_LABELS', () => {
  it('has the label texts of Requirements 10.6 and 21.2', () => {
    expect(CONTROL_LABELS.mode).toBe('Mode (key M)');
    expect(CONTROL_LABELS.orbit).toBe('Orbit (drag, \u2190 \u2192)');
    expect(CONTROL_LABELS.zoom).toBe('Zoom (wheel, + \u2212)');
    expect(CONTROL_LABELS.explode).toBe('Explode (key E)');
    expect(CONTROL_LABELS.explodeToggle).toBe('Explode or assemble (key E)');
    expect(CONTROL_LABELS.reset).toBe('Reset position (key R)');
    expect(CONTROL_LABELS.spin).toBe('Spin impeller (key S)');
    expect(CONTROL_LABELS.about).toBe('About');
  });

  it('has the Tour and Look texts of Requirements 16.1 and 17.1', () => {
    expect(CONTROL_LABELS.tour).toBe('Tour');
    expect(CONTROL_LABELS.look).toBe('Look');
    expect(CONTROL_LABELS.lookTitle).toBe('Switch between Clean engineering and X-ray skeleton');
    expect(CONTROL_LABELS.lookClean).toBe('Clean');
    expect(CONTROL_LABELS.lookSkeleton).toBe('Skeleton');
  });

  it('has no leftover long wording', () => {
    const all = Object.values(CONTROL_LABELS).join('\n');
    expect(all).not.toContain('or keys');
    expect(all).not.toContain('wheel, or');
    expect(all).not.toContain('Stop the tour to use this');
  });
});
