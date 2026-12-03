import { describe, expect, it } from 'vitest';
import { lookSwitchView } from '../src/logic/look-switch.js';
import type { Look } from '../src/ui/storage.js';

// Requirement 17.1. Expected values are typed in by hand.

describe('lookSwitchView', () => {
  it('X_Ray_Skeleton is checked and the Skeleton segment is active', () => {
    expect(lookSwitchView('X_Ray_Skeleton')).toEqual({ checked: true, activeSegment: 'skeleton' });
  });

  it('Clean_Engineering is not checked and the Clean segment is active', () => {
    expect(lookSwitchView('Clean_Engineering')).toEqual({ checked: false, activeSegment: 'clean' });
  });

  it('throws an Error that names an unknown value', () => {
    expect(() => lookSwitchView('bogus' as Look)).toThrow(Error);
    expect(() => lookSwitchView('bogus' as Look)).toThrow(/bogus/);
  });
});
