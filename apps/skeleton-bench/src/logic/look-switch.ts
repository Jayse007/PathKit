// What the Look switch shows for a Look (Requirement 17.1). Pure: no DOM, no state. App code, no PathKit.
import type { Look } from '../ui/storage.js';

export interface LookSwitchView {
  /** The aria-checked value: true for X_Ray_Skeleton (Skeleton), false for Clean_Engineering (Clean). */
  readonly checked: boolean;
  readonly activeSegment: 'clean' | 'skeleton';
}

export function lookSwitchView(look: Look): LookSwitchView {
  switch (look) {
    case 'X_Ray_Skeleton':
      return { checked: true, activeSegment: 'skeleton' };
    case 'Clean_Engineering':
      return { checked: false, activeSegment: 'clean' };
    default:
      throw new Error(`lookSwitchView: unknown Look ${String(look)}`);
  }
}
