import { describe, expect, it } from 'vitest';
import { tourButtonStates, tourLockedStatusText } from '../src/logic/tour-buttons.js';
import type { TourStatus } from '../src/logic/tour-buttons.js';

// Requirements 16.1, 16.4, 16.11. Expected values are typed in by hand.

describe('tourButtonStates', () => {
  it('idle: Play enabled "Start tour", Pause and Stop disabled', () => {
    expect(tourButtonStates('idle')).toEqual({
      play: { enabled: true, name: 'Start tour' },
      pause: { enabled: false, name: 'Pause tour' },
      stop: { enabled: false, name: 'Stop tour' },
    });
  });

  it('playing: Play disabled, Pause and Stop enabled', () => {
    expect(tourButtonStates('playing')).toEqual({
      play: { enabled: false, name: 'Start tour' },
      pause: { enabled: true, name: 'Pause tour' },
      stop: { enabled: true, name: 'Stop tour' },
    });
  });

  it('paused: Play enabled "Resume tour", Pause disabled, Stop enabled', () => {
    expect(tourButtonStates('paused')).toEqual({
      play: { enabled: true, name: 'Resume tour' },
      pause: { enabled: false, name: 'Pause tour' },
      stop: { enabled: true, name: 'Stop tour' },
    });
  });

  it('throws an Error that names an unknown value', () => {
    expect(() => tourButtonStates('bogus' as TourStatus)).toThrow(Error);
    expect(() => tourButtonStates('bogus' as TourStatus)).toThrow(/bogus/);
    expect(() => tourButtonStates(undefined as unknown as TourStatus)).toThrow(/undefined/);
  });
});

describe('tourLockedStatusText', () => {
  it('is empty when idle and the sentence while playing or paused', () => {
    expect(tourLockedStatusText('idle')).toBe('');
    expect(tourLockedStatusText('playing')).toBe('Tour is playing: the other controls are locked.');
    expect(tourLockedStatusText('paused')).toBe('Tour is playing: the other controls are locked.');
  });

  it('throws an Error that names an unknown value', () => {
    expect(() => tourLockedStatusText('bogus' as TourStatus)).toThrow(/bogus/);
  });
});
