// The Motion_Check_Button's text and look (task 36.4.6a, design R6; Requirements 9.5, 9.6, 9.7, 17.4). Pure: no DOM.
//
// The button sits at the right of the first line of the Status_Block. With findings it reads "Motion check · 2
// findings" with a warning-colour border and a small warning diamond; with none it reads "Motion check · no findings"
// with the strong border and no diamond; when the check could not run it says so and keeps the warning look, so a
// failure is never mistaken for "no findings" (Requirement 9.8). The diamond is also drawn by the view, and the
// colour is never the only cue: the text carries the meaning (Requirement 19.4).

const LABEL = 'Motion check';
const SEPARATOR = ' \u00b7 ';
const NO_FINDINGS_TEXT = 'no findings';
const FAILED_TEXT = 'could not run';

export interface MotionCheckButtonState {
  /** The text of the button, for example "Motion check · 2 findings". */
  readonly text: string;
  /** Whether the warning diamond and the warning border show. False means the strong border and no diamond. */
  readonly showDiamond: boolean;
}

/**
 * The text and look of the Motion_Check_Button. `findingCount` is the number of Findings of the main camera;
 * `failed` is true when the check could not run (then the count does not matter). Throws an Error naming the value
 * when the count is not a whole number of 0 or more.
 */
export function motionCheckButtonState(findingCount: number, failed: boolean): MotionCheckButtonState {
  if (!Number.isInteger(findingCount) || findingCount < 0) {
    throw new Error(`motionCheckButtonState: findingCount must be a whole number >= 0, got ${String(findingCount)}`);
  }
  if (failed) return { text: `${LABEL}${SEPARATOR}${FAILED_TEXT}`, showDiamond: true };
  if (findingCount === 0) return { text: `${LABEL}${SEPARATOR}${NO_FINDINGS_TEXT}`, showDiamond: false };
  const noun = findingCount === 1 ? 'finding' : 'findings';
  return { text: `${LABEL}${SEPARATOR}${findingCount} ${noun}`, showDiamond: true };
}
