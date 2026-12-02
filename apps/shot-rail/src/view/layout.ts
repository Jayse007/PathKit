// Layout (task 36.1): fills the regions that index.html defines. It writes the messages of the empty
// regions, puts the Term_Text lines on the lens menu and the main view, and shows the explanation of the
// focused control in the hint line, so keyboard users read the same text that hover shows.
// It touches the DOM, so no test imports this file. The data is in layout-rules.ts.
//
// Hover uses the native `title`. Keyboard focus uses one hint line (#term-hint) that copies the `title`
// of the focused element (or of its nearest ancestor with a title). A native title is never shown on focus,
// so the hint line is what makes the text visible there. One listener pair on the document covers every
// control, including the ones later tasks add, because it reads the title at the moment of focus.
// A title is also the accessible description of a labelled control, so screen readers get the same text.

import {
  EMPTY_REGIONS,
  HINT_PLACEHOLDER,
  TERM_BINDINGS,
  computeLayoutSizes,
  hintTextFor,
  windowSizeNotice,
} from './layout-rules.js';

const HINT_ID = 'term-hint';

// The sizes of the centre column (task 36.4.2b, design R2) are written as CSS variables on <html>. index.html
// declares the 1366 x 640 values as defaults, so the page is laid out before this script runs.
let resizeFrame = 0;

/**
 * Sizes the centre column for the current window: computeLayoutSizes (layout-rules.ts, pure) gives the numbers
 * and this writes --centre-w, --main-w, --main-h, --filmstrip-h and --timeline-h. Runs at start and after a
 * resize (one animation frame per burst). It is not a per-frame path.
 */
export function applySizes(): void {
  const sizes = computeLayoutSizes(window.innerWidth, window.innerHeight);
  const style = document.documentElement.style;
  style.setProperty('--centre-w', `${sizes.centreWidth}px`);
  style.setProperty('--main-w', `${sizes.mainWidth}px`);
  style.setProperty('--main-h', `${sizes.mainHeight}px`);
  style.setProperty('--filmstrip-h', `${sizes.filmstripHeight}px`);
  style.setProperty('--timeline-h', `${sizes.timelineHeight}px`);
}

// ---- the small-window notice (task 36.4.2c, design R2, Requirement 17.19) ----------------------------------
// #window-notice is a fixed strip at the top of the window, so it never moves the layout. windowSizeNotice
// (layout-rules.ts, pure) decides the text. The text is written only when it changes. Once the Dismiss button
// is pressed the strip stays hidden until the page is reloaded; nothing is stored.
const NOTICE_ID = 'window-notice';
const NOTICE_TEXT_ID = 'window-notice-text';
const NOTICE_DISMISS_ID = 'window-notice-dismiss';
const FOCUS_RETURN_ID = 'stage';
let noticeDismissed = false;
let shownNotice: string | null = null;

function updateNotice(width: number, height: number): void {
  const box = document.getElementById(NOTICE_ID);
  const textBox = document.getElementById(NOTICE_TEXT_ID);
  if (box === null || textBox === null) return;
  const text = noticeDismissed ? null : windowSizeNotice(width, height);
  if (text === null) {
    if (shownNotice !== null) {
      textBox.textContent = ''; // a later notice is announced again, because the text changes from empty
      shownNotice = null;
    }
    box.hidden = true;
    return;
  }
  box.hidden = false;
  if (text !== shownNotice) {
    textBox.textContent = text; // role="status": announced once per change, not per resize event
    shownNotice = text;
  }
}

// Everything that follows a resize runs in this one callback: the sizes and the notice.
const onResizeFrame = (): void => {
  resizeFrame = 0;
  applySizes();
  updateNotice(window.innerWidth, window.innerHeight);
};

const scheduleResize = (): void => {
  if (resizeFrame !== 0) return;
  resizeFrame = window.requestAnimationFrame(onResizeFrame);
};

/** Writes the empty-region messages, the term titles and the hint-line listeners. Call once, first. */
export function applyLayout(): void {
  applySizes();
  updateNotice(window.innerWidth, window.innerHeight);
  window.addEventListener('resize', scheduleResize);

  const dismiss = document.getElementById(NOTICE_DISMISS_ID);
  if (dismiss !== null) {
    dismiss.addEventListener('click', () => {
      noticeDismissed = true;
      const hadFocus = document.activeElement === dismiss;
      updateNotice(window.innerWidth, window.innerHeight);
      // A hidden button cannot keep focus: return it to the main view so keyboard use continues from there.
      if (hadFocus) document.getElementById(FOCUS_RETURN_ID)?.focus();
    });
  }

  for (const region of EMPTY_REGIONS) {
    const box = document.getElementById(region.messageId);
    if (box !== null) box.textContent = region.message;
  }

  for (const binding of TERM_BINDINGS) {
    const element = document.getElementById(binding.elementId);
    if (element === null) continue;
    element.title = binding.line.text;
    document.querySelectorAll<HTMLElement>(`label[for="${binding.elementId}"]`).forEach((label) => {
      label.title = binding.line.text;
    });
  }

  const hint = document.getElementById(HINT_ID);
  if (hint === null) return;
  hint.textContent = HINT_PLACEHOLDER;

  document.addEventListener('focusin', (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const titled = target.closest('[title]');
    hint.textContent = hintTextFor(titled === null ? null : titled.getAttribute('title'));
  });
  document.addEventListener('focusout', () => {
    hint.textContent = HINT_PLACEHOLDER;
  });

  // Hover (task 36.4.6b): the same text as focus, so the keys of the icon-only controls are readable with a mouse.
  // A finger has no hover, so touch is ignored. Leaving a control shows the focused control's title again, or the
  // placeholder. pointerout comes before the pointerover of the next element, so moving between controls is smooth.
  document.addEventListener('pointerover', (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const titled = target.closest('[title]');
    if (titled === null) return;
    hint.textContent = hintTextFor(titled.getAttribute('title'));
  });
  document.addEventListener('pointerout', (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const active = document.activeElement;
    const titled = active instanceof Element ? active.closest('[title]') : null;
    hint.textContent = titled === null ? HINT_PLACEHOLDER : hintTextFor(titled.getAttribute('title'));
  });
}

/**
 * Hides or shows the "what to do next" message of an empty region. A later task calls this with `false`
 * when it puts real content in the region. Does nothing for an unknown id.
 */
export function setRegionEmpty(messageId: string, empty: boolean): void {
  const box = document.getElementById(messageId);
  if (box !== null) box.hidden = !empty;
}
