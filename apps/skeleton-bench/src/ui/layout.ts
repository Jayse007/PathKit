// The page layout (Task 20.2, Requirement 20.1): Inventory on the left, Stage in the centre,
// Inspector on the right, Control_Bar at the bottom, Motion_Check as a small region.
// DOM only. All text is set with textContent (no HTML parsing). Not unit tested (no browser in the tests).
import type { Catalogue, MachineId, PartEntry } from '../data/catalogue-types.js';
import { lookSwitchView } from '../logic/look-switch.js';
import { tourButtonStates, tourLockedStatusText } from '../logic/tour-buttons.js';
import { ABOUT_LINES, ABOUT_TITLE } from './about-text.js';
import { createIcon } from './icons.js';
import type { IconName } from './icons.js';
import { EMPTY_INSPECTOR_TEXT, inspectorContent, SAMPLE_DATA_LABEL } from './inspector-text.js';
import type { Look } from './storage.js';
import { buildThumbnail } from './thumbnails.js';

export interface Layout {
  readonly stageHost: HTMLElement;
  readonly motionCheckBody: HTMLElement;
  readonly controlBar: HTMLElement;
  /** Show which Machine card is current. */
  setCurrentMachine(machine: MachineId): void;
  /** Replace the Inspector text and the Parts_List for a Machine. Selected is the Part id or null. */
  setParts(parts: readonly PartEntry[], selectedId: string | null): void;
  /** Open only this Part's details (null closes all), update the empty line, and scroll the Inspector to the button. */
  setSelected(part: PartEntry | null): void;
  /** Show Motion_Check lines in plain words. */
  setMotionCheck(lines: readonly string[]): void;
  /** Bring the Control_Bar into step with the state (slider values, mode button text, readouts). */
  setControls(view: ControlsView): void;
  /** True when the About_Panel is shown. */
  isAboutOpen(): boolean;
  /** Close the About_Panel and move focus to the About button. */
  closeAbout(): void;
  /** Show a one-line hint under the controls (empty text hides it). */
  setHint(text: string): void;
  /** Show an error under the controls. It says what went wrong and what to do (empty text hides it). */
  setMessage(text: string): void;
}

/** The part of the app state the Control_Bar shows. */
export interface ControlsView {
  readonly mode: 'rotate' | 'move';
  readonly orbitAngleDeg: number;
  readonly zoom: number;
  readonly explode: number;
  readonly look: Look;
  readonly machine: MachineId;
  readonly impellerSpin: boolean;
  readonly tour: { readonly status: 'idle' | 'playing' | 'paused' };
}

export interface LayoutHandlers {
  onMachine(machine: MachineId): void;
  onPartActivate(partId: string): void;
  onPartFocus(partId: string | null): void;
  onModeToggle(): void;
  /** Orbit scrub moved: degrees 0 to 359. */
  onOrbitScrub(angleDeg: number): void;
  /** Zoom slider moved: 0 to 1. */
  onZoomSlider(zoom: number): void;
  /** Explode slider moved: 0 to 100. */
  onExplodeSlider(percent: number): void;
  onResetPosition(): void;
  /** The 'Explode or assemble' button (same action as key E). */
  onExplodeToggle(): void;
  /** The 'Spin impeller' toggle button. */
  onSpinToggle(): void;
  onTour(): void;
  /** The Pause button, and the Play button while the Tour is paused (it resumes). */
  onTourPause(): void;
  onTourStop(): void;
  onLookToggle(): void;
}

/** Visible label text with the key hint beside it (Requirements 10.6, 21.2). */
export const CONTROL_LABELS = {
  mode: 'Mode (key M)',
  orbit: 'Orbit (drag, \u2190 \u2192)',
  zoom: 'Zoom (wheel, + \u2212)',
  explode: 'Explode (key E)',
  explodeToggle: 'Explode or assemble (key E)',
  reset: 'Reset position (key R)',
  spin: 'Spin impeller (key S)',
  spinReducedMotion: 'Off: your system asks for less motion',
  /** Visible label above the three Tour icon buttons. Their names come from tourButtonStates. */
  tour: 'Tour',
  /** Visible label above the Look switch, and its fixed aria-label. */
  look: 'Look',
  lookTitle: 'Switch between Clean engineering and X-ray skeleton',
  lookClean: 'Clean',
  lookSkeleton: 'Skeleton',
  about: 'About',
} as const;

/** Class of the opened Part's heading while it is pinned at the top of the Inspector (index.html has the rule). */
const PINNED_HEADING_CLASS = 'part-heading--open';
/** The pinned heading sits 6 px below the Inspector's top edge (sticky top -4px with 10px padding). */
const PINNED_HEADING_OFFSET_PX = 6;

function make<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  options: { id?: string; className?: string; text?: string; label?: string } = {},
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (options.id !== undefined) node.id = options.id;
  if (options.className !== undefined) node.className = options.className;
  if (options.text !== undefined) node.textContent = options.text;
  if (options.label !== undefined) node.setAttribute('aria-label', options.label);
  return node;
}

export function createLayout(doc: Document, root: HTMLElement, catalogue: Catalogue, handlers: LayoutHandlers): Layout {
  root.textContent = '';
  const shell = make(doc, 'div', { className: 'bench' });

  // Inventory (left): one card per Machine.
  const inventory = make(doc, 'nav', { id: 'inventory', className: 'region', label: 'Inventory' });
  inventory.appendChild(make(doc, 'h2', { text: 'Inventory' }));
  const cards = new Map<MachineId, HTMLButtonElement>();
  for (const machine of catalogue.machines) {
    const card = make(doc, 'button', { className: 'card' });
    card.type = 'button';
    card.appendChild(buildThumbnail(doc, machine.id));
    card.appendChild(make(doc, 'span', { className: 'card-name', text: machine.name }));
    card.setAttribute('aria-pressed', 'false');
    card.addEventListener('click', () => handlers.onMachine(machine.id));
    cards.set(machine.id, card);
    inventory.appendChild(card);
  }

  // Motion_Check (small region, under the Inventory).
  const motionCheck = make(doc, 'section', { id: 'motion-check', className: 'region small', label: 'Motion check' });
  motionCheck.appendChild(make(doc, 'h2', { text: 'Motion check' }));
  const motionCheckBody = make(doc, 'ul', { className: 'plain-list' });
  motionCheck.appendChild(motionCheckBody);
  const left = make(doc, 'div', { className: 'left-column' });
  left.appendChild(inventory);
  left.appendChild(motionCheck);

  // Stage (centre).
  const stageHost = make(doc, 'main', { id: 'stage', className: 'stage', label: 'Stage' });

  // Inspector (right) with the Parts_List.
  const inspector = make(doc, 'aside', { id: 'inspector', className: 'region', label: 'Inspector' });
  inspector.appendChild(make(doc, 'h2', { text: 'Inspector' }));
  // Shown only while no Part is selected (Requirement 14.5). No aria-live: the button's aria-expanded is announced.
  const emptyLine = make(doc, 'p', { className: 'muted', text: EMPTY_INSPECTOR_TEXT });
  inspector.appendChild(emptyLine);
  inspector.appendChild(make(doc, 'h3', { text: 'Parts' }));
  const partsList = make(doc, 'div', { id: 'parts-list', className: 'parts-list' });
  partsList.setAttribute('role', 'group');
  partsList.setAttribute('aria-label', 'Parts list');
  inspector.appendChild(partsList);

  // Control_Bar (bottom): Rotate / Move toggle, orbit scrub, zoom slider, explode slider, Explode button,
  // Reset position, Spin impeller, Tour controls, Look toggle and About button.
  const controlBar = make(doc, 'footer', { id: 'control-bar', className: 'control-bar', label: 'Control bar' });
  // Two rows and two columns (Requirement 20.2). The DOM order is the keyboard order: left row 1, left row 2,
  // right row 1, right row 2. The grid places each cell by row and column in index.html.
  const barGrid = make(doc, 'div', { className: 'bar-grid' });
  const controlRow = make(doc, 'div', { className: 'bar-cell bar-left-1' });
  const controlRow2 = make(doc, 'div', { className: 'bar-cell bar-left-2' });
  const tourCell = make(doc, 'div', { className: 'bar-cell bar-right-1' });
  const lookCell = make(doc, 'div', { className: 'bar-cell bar-right-2' });

  const modeButton = make(doc, 'button', { id: 'mode-toggle', className: 'control-button' });
  modeButton.type = 'button';
  modeButton.addEventListener('click', () => handlers.onModeToggle());
  const modeGroup = make(doc, 'div', { className: 'control' });
  modeGroup.appendChild(make(doc, 'span', { className: 'control-label', text: CONTROL_LABELS.mode }));
  modeGroup.appendChild(modeButton);
  controlRow.appendChild(modeGroup);

  function addSlider(
    id: string,
    labelText: string,
    min: number,
    max: number,
    step: number,
    onInput: (value: number) => void,
  ): { input: HTMLInputElement; readout: HTMLSpanElement } {
    const group = make(doc, 'div', { className: 'control slider-control' });
    // The label and the value share one line: the label on the left, the value at the right end.
    const head = make(doc, 'div', { className: 'slider-head' });
    const label = doc.createElement('label');
    label.htmlFor = id;
    label.className = 'control-label';
    label.textContent = labelText;
    const input = doc.createElement('input');
    input.type = 'range';
    input.id = id;
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.addEventListener('input', () => {
      const value = Number(input.value);
      if (Number.isFinite(value)) onInput(value);
    });
    const readout = make(doc, 'span', { className: 'control-readout' });
    head.appendChild(label);
    head.appendChild(readout);
    group.appendChild(head);
    group.appendChild(input);
    controlRow.appendChild(group);
    return { input, readout };
  }
  const orbitControl = addSlider('orbit-scrub', CONTROL_LABELS.orbit, 0, 359, 1, (v) => handlers.onOrbitScrub(v));
  const zoomControl = addSlider('zoom-slider', CONTROL_LABELS.zoom, 0, 1, 0.01, (v) => handlers.onZoomSlider(v));
  const explodeControl = addSlider('explode-slider', CONTROL_LABELS.explode, 0, 100, 1, (v) => handlers.onExplodeSlider(v));

  // Visible button for the E shortcut (Requirement 22.8).
  const explodeButton = make(doc, 'button', { id: 'explode-toggle', className: 'control-button', text: CONTROL_LABELS.explodeToggle });
  explodeButton.type = 'button';
  explodeButton.addEventListener('click', () => handlers.onExplodeToggle());

  const resetButton = make(doc, 'button', { id: 'reset-position', className: 'control-button', text: CONTROL_LABELS.reset });
  resetButton.type = 'button';
  resetButton.addEventListener('click', () => handlers.onResetPosition());

  // Spin impeller toggle (Requirements 13.5, 22.5): shown only while the Pump is the current Machine.
  const spinGroup = make(doc, 'div', { className: 'control spin-group' });
  const spinButton = make(doc, 'button', { id: 'spin-toggle', className: 'control-button', text: CONTROL_LABELS.spin });
  spinButton.type = 'button';
  spinButton.setAttribute('aria-pressed', 'true');
  spinButton.addEventListener('click', () => handlers.onSpinToggle());
  const spinNote = make(doc, 'span', { id: 'spin-note', className: 'control-readout', text: CONTROL_LABELS.spinReducedMotion });
  spinNote.hidden = true;
  spinGroup.appendChild(spinButton);
  spinGroup.appendChild(spinNote);
  spinGroup.hidden = true;

  // Tour group (Requirements 16.1, 16.4): the label "Tour" above three round icon-only buttons. All three are
  // always in the page and visible. Their names and enabled states come from tourButtonStates (setControls).
  let tourStatus: 'idle' | 'playing' | 'paused' = 'idle';
  const tourGroup = make(doc, 'div', { className: 'control tour-group' });
  tourGroup.setAttribute('role', 'group');
  tourGroup.setAttribute('aria-label', CONTROL_LABELS.tour);
  const tourLabel = make(doc, 'span', { className: 'control-label', text: CONTROL_LABELS.tour });
  tourLabel.setAttribute('aria-hidden', 'true');
  const tourButtons = make(doc, 'div', { className: 'tour-buttons' });
  function makeTourButton(id: string, className: string, icon: IconName, name: string): HTMLButtonElement {
    const button = make(doc, 'button', { id, className: `tour-button ${className}` });
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.title = name;
    button.appendChild(createIcon(doc, icon));
    return button;
  }
  const initialTour = tourButtonStates('idle');
  const tourButton = makeTourButton('tour-button', 'tour-play', 'play', initialTour.play.name);
  // Play starts the Tour when idle and resumes it when paused (it is disabled while the Tour plays).
  tourButton.addEventListener('click', () => {
    if (tourStatus === 'idle') handlers.onTour();
    else if (tourStatus === 'paused') handlers.onTourPause();
  });
  const pauseButton = makeTourButton('tour-pause', 'tour-pause', 'pause', initialTour.pause.name);
  pauseButton.addEventListener('click', () => handlers.onTourPause());
  const stopButton = makeTourButton('tour-stop', 'tour-stop', 'stop', initialTour.stop.name);
  stopButton.addEventListener('click', () => handlers.onTourStop());
  tourButton.disabled = !initialTour.play.enabled;
  pauseButton.disabled = !initialTour.pause.enabled;
  stopButton.disabled = !initialTour.stop.enabled;
  tourButtons.appendChild(tourButton);
  tourButtons.appendChild(pauseButton);
  tourButtons.appendChild(stopButton);
  tourGroup.appendChild(tourLabel);
  tourGroup.appendChild(tourButtons);
  tourCell.appendChild(tourGroup);

  // Look switch (Requirement 17.1): one button shaped as a pill with two non-interactive segments. A click,
  // Enter or Space anywhere on it flips the Look. The segments have pointer-events: none (index.html), so a
  // click on the active segment reaches the button too.
  const lookGroup = make(doc, 'div', { className: 'control look-group' });
  const lookLabel = make(doc, 'span', { className: 'control-label', text: CONTROL_LABELS.look });
  lookLabel.setAttribute('aria-hidden', 'true');
  const lookButton = make(doc, 'button', { id: 'look-toggle', className: 'look-switch' });
  lookButton.type = 'button';
  lookButton.setAttribute('role', 'switch');
  lookButton.setAttribute('aria-label', CONTROL_LABELS.look);
  lookButton.setAttribute('aria-checked', 'true');
  lookButton.title = CONTROL_LABELS.lookTitle;
  const lookCleanSegment = make(doc, 'span', { className: 'look-segment', text: CONTROL_LABELS.lookClean });
  const lookSkeletonSegment = make(doc, 'span', { className: 'look-segment', text: CONTROL_LABELS.lookSkeleton });
  lookButton.appendChild(lookCleanSegment);
  lookButton.appendChild(lookSkeletonSegment);
  lookButton.addEventListener('click', () => handlers.onLookToggle());
  lookGroup.appendChild(lookLabel);
  lookGroup.appendChild(lookButton);
  lookCell.appendChild(lookGroup);

  // Row 2, left, in this order: Spin impeller (Pump only), Explode or assemble, Reset position, About.
  controlRow2.appendChild(spinGroup);
  controlRow2.appendChild(explodeButton);
  controlRow2.appendChild(resetButton);

  // About button (Requirement 24.10) and the About_Panel it opens.
  const aboutButton = make(doc, 'button', { id: 'about-button', className: 'control-button', text: CONTROL_LABELS.about });
  aboutButton.type = 'button';
  aboutButton.setAttribute('aria-expanded', 'false');
  aboutButton.setAttribute('aria-controls', 'about-panel');
  controlRow2.appendChild(aboutButton);

  const aboutPanel = make(doc, 'section', { id: 'about-panel', className: 'about-panel', label: ABOUT_TITLE });
  aboutPanel.hidden = true;
  aboutPanel.appendChild(make(doc, 'h2', { text: ABOUT_TITLE }));
  for (const line of ABOUT_LINES) aboutPanel.appendChild(make(doc, 'p', { text: line }));
  const aboutClose = make(doc, 'button', { id: 'about-close', className: 'control-button', text: 'Close' });
  aboutClose.type = 'button';
  aboutPanel.appendChild(aboutClose);
  function setAboutOpen(open: boolean): void {
    aboutPanel.hidden = !open;
    aboutButton.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) aboutClose.focus();
    else aboutButton.focus();
  }
  aboutButton.addEventListener('click', () => setAboutOpen(aboutPanel.hidden));
  aboutClose.addEventListener('click', () => setAboutOpen(false));

  const hintLine = make(doc, 'p', { id: 'control-hint', className: 'muted' });
  hintLine.setAttribute('role', 'status');
  hintLine.hidden = true;
  const messageLine = make(doc, 'p', { id: 'control-message', className: 'control-message' });
  messageLine.setAttribute('role', 'alert');
  messageLine.hidden = true;
  // One visually hidden status element (Requirement 16.11): the lock is also told to screen readers in words.
  const tourStatusLine = make(doc, 'p', { id: 'tour-status', className: 'visually-hidden' });
  tourStatusLine.setAttribute('role', 'status');
  barGrid.appendChild(controlRow);
  barGrid.appendChild(controlRow2);
  barGrid.appendChild(tourCell);
  barGrid.appendChild(lookCell);
  controlBar.appendChild(barGrid);
  controlBar.appendChild(hintLine);
  controlBar.appendChild(messageLine);
  controlBar.appendChild(tourStatusLine);

  shell.appendChild(left);
  shell.appendChild(stageHost);
  shell.appendChild(aboutPanel);
  shell.appendChild(inspector);
  shell.appendChild(controlBar);
  root.appendChild(shell);

  let lastTourStatus: 'idle' | 'playing' | 'paused' = 'idle';
  const buttons = new Map<string, HTMLButtonElement>();
  const headings = new Map<string, HTMLElement>();
  const panels = new Map<string, HTMLElement>();

  /** Open or close one Part's details and keep aria-expanded in step with the hidden state. */
  function setOpen(id: string, open: boolean): void {
    buttons.get(id)?.setAttribute('aria-expanded', open ? 'true' : 'false');
    const panel = panels.get(id);
    if (panel !== undefined) panel.hidden = !open;
  }

  /** The panel under a button: Job, Material, Typical position and the sample specification. */
  function buildPanel(part: PartEntry, panelId: string, buttonId: string): HTMLDivElement {
    const panel = make(doc, 'div', { id: panelId, className: 'part-panel' });
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', buttonId);
    const content = inspectorContent(part);
    if (content.kind !== 'part') return panel;
    const fields: ReadonlyArray<readonly [string, string]> = [
      ['Job', content.job],
      ['Material', content.material],
      ['Typical position', content.positionText],
    ];
    for (const [label, value] of fields) {
      const p = make(doc, 'p');
      p.appendChild(make(doc, 'strong', { text: `${label}: ` }));
      p.appendChild(doc.createTextNode(value));
      panel.appendChild(p);
    }
    for (const spec of content.sampleSpecs) {
      const p = make(doc, 'p');
      p.appendChild(make(doc, 'strong', { text: `${spec.label}: ` }));
      p.appendChild(doc.createTextNode(`${spec.value} `));
      p.appendChild(make(doc, 'span', { className: 'badge', text: `(${SAMPLE_DATA_LABEL})` }));
      panel.appendChild(p);
    }
    return panel;
  }

  function setCurrentMachine(machine: MachineId): void {
    for (const [id, card] of cards) {
      card.setAttribute('aria-pressed', id === machine ? 'true' : 'false');
    }
  }

  function setParts(parts: readonly PartEntry[], selectedId: string | null): void {
    partsList.textContent = '';
    buttons.clear();
    headings.clear();
    panels.clear();
    for (const part of parts) {
      const buttonId = `part-button-${part.id}`;
      const panelId = `part-panel-${part.id}`;
      const button = make(doc, 'button', { id: buttonId, className: 'part-button', text: part.name });
      button.type = 'button';
      button.setAttribute('aria-controls', panelId);
      button.addEventListener('click', () => handlers.onPartActivate(part.id));
      button.addEventListener('focus', () => handlers.onPartFocus(part.id));
      button.addEventListener('blur', () => handlers.onPartFocus(null));
      const heading = make(doc, 'h4', { className: 'part-heading' });
      heading.appendChild(button);
      buttons.set(part.id, button);
      headings.set(part.id, heading);
      panels.set(part.id, buildPanel(part, panelId, buttonId));
      setOpen(part.id, part.id === selectedId);
      // A list rebuilt with a selection pins that Part's heading (Requirement 14.11).
      if (part.id === selectedId) heading.classList.add(PINNED_HEADING_CLASS);
      partsList.appendChild(heading);
      const panel = panels.get(part.id);
      if (panel !== undefined) partsList.appendChild(panel);
    }
  }

  function setSelected(part: PartEntry | null): void {
    // 1. Unpin every heading first, also when part is null, so closing a Part clears the pin.
    for (const heading of headings.values()) heading.classList.remove(PINNED_HEADING_CLASS);
    // 2. Open only the chosen Part's details.
    for (const id of buttons.keys()) {
      setOpen(id, part !== null && id === part.id);
    }
    emptyLine.hidden = part !== null;
    if (part === null) return;
    const heading = headings.get(part.id);
    if (heading === undefined) return;
    // 3. Measure with the heading, before the class is added: a sticky element's offsetTop includes its shift, and
    //    once the heading is sticky the button's offsetParent changes. #inspector is position: relative, so
    //    offsetTop is measured from the Inspector. 6 px is where the pinned heading sits below the Inspector's edge.
    const target = heading.offsetTop - PINNED_HEADING_OFFSET_PX;
    // 4. Scroll only the Inspector (not the page) so this Part's heading is at its top (Requirement 14.11).
    const reduced = doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
    inspector.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' });
    // 5. Then pin it, so it stays at the top while the details scroll.
    heading.classList.add(PINNED_HEADING_CLASS);
  }

  function setMotionCheck(lines: readonly string[]): void {
    motionCheckBody.textContent = '';
    for (const line of lines) {
      motionCheckBody.appendChild(make(doc, 'li', { text: line }));
    }
  }

  function setControls(view: ControlsView): void {
    modeButton.textContent = view.mode === 'rotate' ? 'Rotate (press M for Move)' : 'Move (press M for Rotate)';
    modeButton.setAttribute('aria-pressed', view.mode === 'move' ? 'true' : 'false');
    // The scrub shows the angle wrapped to 0 to 359 whole degrees.
    const wrapped = Math.floor((((view.orbitAngleDeg % 360) + 360) % 360) + 0.5) % 360;
    orbitControl.input.value = String(wrapped);
    orbitControl.readout.textContent = `${wrapped}\u00b0`;
    zoomControl.input.value = String(view.zoom);
    zoomControl.readout.textContent = `${Math.round(view.zoom * 100)}%`;
    explodeControl.input.value = String(view.explode);
    explodeControl.readout.textContent = `${Math.round(view.explode)}%`;

    // Spin toggle: shown only for the Pump. Under reduced motion it shows off and disabled, with the words.
    const reducedMotion = doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
    spinGroup.hidden = view.machine !== 'pump';
    spinButton.setAttribute('aria-pressed', view.impellerSpin && !reducedMotion ? 'true' : 'false');
    // Disabled under reduced motion, and while the Tour plays or is paused.
    spinButton.disabled = reducedMotion || view.tour.status !== 'idle';
    spinNote.hidden = !reducedMotion;

    // Look switch: aria-checked is true for X_Ray_Skeleton (Skeleton). The active segment changes fill and weight.
    const lookView = lookSwitchView(view.look);
    lookButton.setAttribute('aria-checked', lookView.checked ? 'true' : 'false');
    lookCleanSegment.classList.toggle('is-active', lookView.activeSegment === 'clean');
    lookSkeletonSegment.classList.toggle('is-active', lookView.activeSegment === 'skeleton');

    // Tour controls. The orbit, zoom, explode, Explode or assemble, Reset and Spin controls are disabled while
    // the Tour plays and also while it is paused: the state accepts them when paused, but the Stage still shows
    // the Tour camera, so a change would not be visible. They show the disabled look; a hidden status line
    // says why (Requirement 16.11).
    const status = view.tour.status;
    const locked = status !== 'idle';
    orbitControl.input.disabled = locked;
    zoomControl.input.disabled = locked;
    explodeControl.input.disabled = locked;
    explodeButton.disabled = locked;
    resetButton.disabled = locked;
    tourStatusLine.textContent = tourLockedStatusText(status);
    tourStatus = status;
    const states = tourButtonStates(status);
    tourButton.disabled = !states.play.enabled;
    tourButton.setAttribute('aria-label', states.play.name);
    tourButton.title = states.play.name;
    pauseButton.disabled = !states.pause.enabled;
    pauseButton.setAttribute('aria-label', states.pause.name);
    pauseButton.title = states.pause.name;
    stopButton.disabled = !states.stop.enabled;
    stopButton.setAttribute('aria-label', states.stop.name);
    stopButton.title = states.stop.name;
    // A button that becomes disabled loses focus, so hand it to the button that takes over:
    // Pause after a start or a resume, Play after a pause, a stop or the end of the Tour.
    if (status !== lastTourStatus) {
      const active = doc.activeElement;
      const onTourControl = active === tourButton || active === pauseButton || active === stopButton || active === doc.body;
      if (onTourControl) {
        if (status === 'playing') pauseButton.focus();
        else tourButton.focus();
      }
      lastTourStatus = status;
    }
  }

  function setHint(text: string): void {
    hintLine.textContent = text;
    hintLine.hidden = text === '';
  }

  function setMessage(text: string): void {
    messageLine.textContent = text;
    messageLine.hidden = text === '';
  }

  return {
    stageHost,
    motionCheckBody,
    controlBar,
    setCurrentMachine,
    setParts,
    setSelected,
    setMotionCheck,
    setControls,
    isAboutOpen: () => !aboutPanel.hidden,
    closeAbout: () => setAboutOpen(false),
    setHint,
    setMessage,
  };
}
