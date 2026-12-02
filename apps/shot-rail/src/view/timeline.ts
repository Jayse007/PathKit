// Timeline (task 34.1, restyled in task 36.4.5b: design R5): the transport (step back, play or pause, step
// forward) with the time readout under it, and a track with the (still empty) filmstrip area, the ruler, the
// playhead with its pill, and the finding diamonds. It owns the transport state and the one animation-frame
// loop. It touches the DOM and reads the clock (performance.now and the requestAnimationFrame timestamp), so no
// test imports this file. The pure rules (time texts, ruler ticks, label visibility, pill position, mark frames)
// are in timeline-rules.ts, the names of the icon-only buttons in icon-button-rules.ts. All play, pause, seek
// and step logic is in ../logic/playback.ts; this file only calls it.
//
// The Timeline never bakes: it has no way to. It reports each change of frame (or of playing) through
// onChange, and the caller evaluates and draws. It starts paused at frame 0 and never starts by itself:
// only a press of the Play button (or the Space key) calls playPlayback. The step buttons seek and pause.
//
// The animation-frame loop runs only while playing. Per step it makes one small PlaybackState object,
// because stepPlayback returns a new one. Nothing else is created per frame: the loop function, the tick
// object, every time text, the playhead and pill transforms and the ruler are made once per shot and per
// track width (setShot, and a resize of the track), and the per-frame path only assigns strings and numbers
// that already exist.
//
// The filmstrip (task 36.4.5c): a grid for the six pictures (the element with the id "strip", which main.ts gives
// to shot-strip.ts; this file never draws a picture) with the native scrub slider laid over it. The slider takes
// no pointer events, so the keyboard and screen readers use it and the pointer is handled here: a press that moves
// more than 4 px is a drag and scrubs (the pointer is captured only then); a press and release without that
// movement is a click on a picture, which shot-strip.ts turns into a seek. While the pointer hovers the filmstrip
// (a mouse or a pen, not a finger) a dashed guide and an outlined pill show the frame under it.

import { scrubToFrame } from '../logic/frame-mapper.js';
import type { Finding } from '../logic/pathkit.js';
import {
  initialPlaybackState,
  pausePlayback,
  playPlayback,
  seekPlayback,
  stepPlayback,
} from '../logic/playback.js';
import type { PlaybackState } from '../logic/playback.js';
import type { CameraRig } from './camera-rig.js';
import { iconButtonText } from './icon-button-rules.js';
import type { IconButtonId } from './icon-button-rules.js';
import { createSolidIcon } from './icons.js';
import {
  PILL_WIDTH_PX,
  RULER_LABEL_MARGIN_PX,
  buildTimeTexts,
  dragExceedsThreshold,
  findingMarkFrames,
  findingMarksSummary,
  frameAtPosition,
  lastFrameOf,
  pillCentre,
  rulerLabelVisible,
  rulerLabelWidthPx,
  rulerTicks,
} from './timeline-rules.js';
import type { TimeTexts } from './timeline-rules.js';

// View-only values (not in the design's Named constants table).
const SCRUB_ID = 'timeline-scrub';
const SCRUB_LABEL = 'Scrub';
const SCRUB_TOOLTIP =
  'Go to any frame of the shot. Drag, or Tab to it and use Left and Right (one frame), Home (first frame) and End (last frame). Scrubbing pauses playback.';
const READOUT_TOOLTIP = 'The frame on screen, the last frame, and the time at 30 frames per second.';
const PILL_TOOLTIP = 'The frame the playhead is on, and its time in seconds.';
const MARKS_TOOLTIP = 'Marks show the frames where the motion check found something.';
const PICTURES_ID = 'strip'; // the container shot-strip.ts is given (main.ts looks it up by this id)
const HOVER_PILL_TOOLTIP = 'The frame under the pointer, and its time in seconds.';
const POINTER_MOUSE = 'mouse';
const POINTER_PEN = 'pen';
const STEP_ICON_SIZE_PX = 16;
const PLAY_ICON_SIZE_PX = 20;
const DIAMOND_SIZE_PX = 10;
const PLAYHEAD_WIDTH_PX = 2;
const NOT_SHOWN = -1;
const VISIBLE = 'visible';
const HIDDEN = 'hidden';

/** What changed. One object, reused for every call of onChange; read it, do not keep it. */
export interface TimelineTick {
  /** The displayed frame to show. A whole number in [0, last frame]. */
  frame: number;
  /** Whether the Timeline is playing after this change. */
  playing: boolean;
  /** Clock time of this change in ms (the animation-frame timestamp in the loop, performance.now otherwise). */
  nowMs: number;
  /** true for every change except a plain step of the loop; false means "grid: redraw at the 10 Hz rate only". */
  gridChanged: boolean;
}

export interface TimelineOptions {
  /** Mirrors the transport state (setDisplayedFrame, setPlaying) so BakeOutcome reports it. Never bakes. */
  rig: CameraRig;
  shotLengthFrames: number;
  /** The findings to mark (the main camera's, from rig.findingsForMain()). */
  findings: readonly Finding[];
  /** Called when the frame or the playing flag changes. Evaluate and draw here. */
  onChange: (tick: Readonly<TimelineTick>) => void;
}

export interface Timeline {
  /** The displayed frame. */
  frame(): number;
  isPlaying(): boolean;
  /** The last frame of the shot (task 37.2, for the End key). */
  lastFrame(): number;
  /** Play if paused, pause if playing: the same as a press of the Play button (task 37.2, Space key). */
  togglePlay(): void;
  /**
   * Go to a frame (clamped to the shot, rounded) and pause, as scrubbing does. Never starts playback.
   * A value that is not finite is ignored. Used by the step and first/last keys (task 37.2).
   */
  seekTo(frame: number): void;
  /** Pause. Calls onChange only when it was playing. Call this before and after any re-bake or settings change. */
  pause(): void;
  /**
   * A new shot (after a re-bake): pauses, keeps the frame inside the new range, rebuilds the slider range,
   * the time texts, the ruler and the marks. Does NOT call onChange: the caller draws the frame (see frame()).
   */
  setShot(shotLengthFrames: number, findings: readonly Finding[]): void;
  /** Stop the loop and remove the controls. */
  dispose(): void;
}

function makeElement<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

/** Builds the Timeline inside `container`. Starts paused at frame 0. Does not call onChange: draw frame 0 yourself. */
export function createTimeline(container: HTMLElement, options: TimelineOptions): Timeline {
  const { rig, onChange } = options;

  let lastFrame = lastFrameOf(options.shotLengthFrames);
  let texts: TimeTexts = buildTimeTexts(options.shotLengthFrames);
  let findings: readonly Finding[] = options.findings;
  let state: PlaybackState = initialPlaybackState();

  // --- controls (setup, runs once) ---------------------------------------------------------
  const transport = makeElement('div', 'tl-transport');
  const buttons = makeElement('div', 'tl-buttons');
  const backButton = makeElement('button', 'tl-step');
  backButton.type = 'button';
  const playButton = makeElement('button', 'tl-play');
  playButton.type = 'button';
  const forwardButton = makeElement('button', 'tl-step');
  forwardButton.type = 'button';
  buttons.append(backButton, playButton, forwardButton);
  const readoutPill = makeElement('span', 'tl-readout');
  readoutPill.title = READOUT_TOOLTIP;
  transport.append(buttons, readoutPill);

  // Names and tooltips from the pure table (Requirements 18.1, 18.2): the key is in the name where there is one.
  const applyButtonText = (button: HTMLButtonElement, id: IconButtonId, playing: boolean): void => {
    const text = iconButtonText(id, playing);
    button.setAttribute('aria-label', text.name);
    button.title = text.tooltip;
  };
  applyButtonText(backButton, 'step-back', false);
  applyButtonText(forwardButton, 'step-forward', false);
  backButton.appendChild(createSolidIcon('stepBack', STEP_ICON_SIZE_PX));
  forwardButton.appendChild(createSolidIcon('stepForward', STEP_ICON_SIZE_PX));
  applyButtonText(playButton, 'play', false);
  playButton.appendChild(createSolidIcon('play', PLAY_ICON_SIZE_PX));

  const track = makeElement('div', 'tl-track');
  const filmstrip = makeElement('div', 'tl-filmstrip');
  const slider = makeElement('input', 'tl-scrub');
  slider.type = 'range';
  slider.id = SCRUB_ID;
  slider.min = '0';
  slider.max = String(lastFrame);
  slider.step = '1';
  slider.value = '0';
  slider.title = SCRUB_TOOLTIP;
  slider.setAttribute('aria-label', SCRUB_LABEL);
  // The slider comes first in the page order (so Tab reaches it before the six pictures) and is drawn over them.
  const pictures = makeElement('div', 'tl-pictures');
  pictures.id = PICTURES_ID;
  const hoverLine = makeElement('div', 'tl-hover-line');
  hoverLine.hidden = true;
  hoverLine.setAttribute('aria-hidden', 'true');
  filmstrip.append(slider, pictures, hoverLine);

  const ruler = makeElement('div', 'tl-ruler');
  const marksLayer = makeElement('div', 'tl-marks');
  marksLayer.title = MARKS_TOOLTIP;
  const pill = makeElement('div', 'tl-pill');
  pill.title = PILL_TOOLTIP;
  const hoverPill = makeElement('div', 'tl-hover-pill');
  hoverPill.title = HOVER_PILL_TOOLTIP;
  hoverPill.hidden = true;
  hoverPill.setAttribute('aria-hidden', 'true');
  ruler.append(marksLayer, pill, hoverPill);
  const playhead = makeElement('div', 'tl-playhead');
  playhead.setAttribute('aria-hidden', 'true');
  // The text form of the marks, so colour and position are not the only cue (Requirement 19.4).
  const summary = makeElement('div', 'visually-hidden');
  track.append(filmstrip, ruler, playhead, summary);

  container.replaceChildren(transport, track);

  // --- geometry: built once per shot and per track width, never per frame -------------------
  let trackWidth = 0;
  let headTransforms: string[] = [];
  let pillTransforms: string[] = [];
  let pillLefts: number[] = [];
  let labelEls: HTMLElement[] = [];
  let labelLefts: number[] = [];
  let labelWidths: number[] = [];
  let labelShown: boolean[] = [];

  const xOf = (frame: number): number => (lastFrame <= 0 ? 0 : (frame / lastFrame) * trackWidth);

  const buildFrameGeometry = (): void => {
    const heads: string[] = [];
    const pillShifts: string[] = [];
    const lefts: number[] = [];
    for (let frame = 0; frame <= lastFrame; frame++) {
      const x = xOf(frame);
      const left = pillCentre(x, PILL_WIDTH_PX, trackWidth) - PILL_WIDTH_PX / 2;
      heads.push(`translateX(${x - PLAYHEAD_WIDTH_PX / 2}px)`);
      pillShifts.push(`translateX(${left}px)`);
      lefts.push(left);
    }
    headTransforms = heads;
    pillTransforms = pillShifts;
    pillLefts = lefts;
  };

  const buildRuler = (): void => {
    const nodes: HTMLElement[] = [];
    const labels: HTMLElement[] = [];
    const lefts: number[] = [];
    const widths: number[] = [];
    for (const tick of rulerTicks(lastFrame)) {
      const x = xOf(tick.frame);
      const tickEl = makeElement('span', 'tl-tick');
      tickEl.style.transform = `translateX(${x}px)`;
      nodes.push(tickEl);
      if (tick.labelled) {
        const labelEl = makeElement('span', 'tl-label');
        labelEl.textContent = tick.label;
        labelEl.style.transform = `translateX(${x}px)`;
        nodes.push(labelEl);
        labels.push(labelEl);
        lefts.push(x);
        widths.push(rulerLabelWidthPx(tick.label));
      }
    }
    const frames = findingMarkFrames(findings, lastFrame);
    for (const frame of frames) {
      const diamond = makeElement('span', 'tl-diamond');
      diamond.title = `Finding at frame ${frame}`;
      diamond.setAttribute('aria-hidden', 'true');
      diamond.appendChild(createSolidIcon('diamond', DIAMOND_SIZE_PX));
      diamond.style.transform = `translateX(${xOf(frame) - DIAMOND_SIZE_PX / 2}px)`;
      nodes.push(diamond);
    }
    marksLayer.replaceChildren(...nodes);
    summary.textContent = findingMarksSummary(frames);
    labelEls = labels;
    labelLefts = lefts;
    labelWidths = widths;
    labelShown = labels.map(() => true);
  };

  // --- state to screen ---------------------------------------------------------------------
  let shownFrame = NOT_SHOWN;
  let shownPlaying = false;
  const tick: TimelineTick = { frame: 0, playing: false, nowMs: 0, gridChanged: true };

  // The frame under the hovering pointer, or NOT_SHOWN (no hover guide).
  let hoverFrame = NOT_SHOWN;

  // Hides any ruler label that would touch the playhead pill or the hover pill. Numbers and booleans only:
  // nothing is created.
  const updateLabels = (pillLeft: number): void => {
    const hoverLeft = hoverFrame === NOT_SHOWN ? 0 : pillLefts[hoverFrame];
    for (let i = 0; i < labelEls.length; i++) {
      let visible = rulerLabelVisible(labelLefts[i], labelWidths[i], pillLeft, PILL_WIDTH_PX, RULER_LABEL_MARGIN_PX);
      if (visible && hoverFrame !== NOT_SHOWN) {
        visible = rulerLabelVisible(labelLefts[i], labelWidths[i], hoverLeft, PILL_WIDTH_PX, RULER_LABEL_MARGIN_PX);
      }
      if (visible !== labelShown[i]) {
        labelEls[i].style.visibility = visible ? VISIBLE : HIDDEN;
        labelShown[i] = visible;
      }
    }
  };

  // Per-frame path: assigns numbers, and strings that already exist. Creates nothing.
  const syncControls = (): void => {
    if (state.frame !== shownFrame) {
      const frame = state.frame;
      slider.valueAsNumber = frame;
      readoutPill.textContent = texts.readout[frame];
      pill.textContent = texts.pill[frame];
      slider.setAttribute('aria-valuetext', texts.pill[frame]);
      if (trackWidth > 0) {
        playhead.style.transform = headTransforms[frame];
        pill.style.transform = pillTransforms[frame];
        updateLabels(pillLefts[frame]);
      }
      shownFrame = frame;
    }
    if (state.playing !== shownPlaying) {
      // Only when playing changes (not per frame): a new icon, name and tooltip.
      applyButtonText(playButton, 'play', state.playing);
      playButton.replaceChildren(createSolidIcon(state.playing ? 'pause' : 'play', PLAY_ICON_SIZE_PX));
      shownPlaying = state.playing;
    }
    rig.setDisplayedFrame(state.frame);
    rig.setPlaying(state.playing);
  };

  // Rebuilds everything that depends on the shot or on the track width, then draws the current frame again.
  const layoutAll = (): void => {
    const width = track.clientWidth;
    if (width > 0) trackWidth = width;
    // The hover guide is for the old layout: hide it (the pointer shows it again on its next move).
    hoverFrame = NOT_SHOWN;
    hoverLine.hidden = true;
    hoverPill.hidden = true;
    buildFrameGeometry();
    buildRuler();
    shownFrame = NOT_SHOWN;
    syncControls();
  };

  // A resize of the track (a window resize) moves the ticks, the playhead and the pill.
  const observer = new ResizeObserver(() => {
    if (track.clientWidth > 0 && track.clientWidth !== trackWidth) layoutAll();
  });
  observer.observe(track);
  layoutAll();

  // A failure while drawing (a caller defect, design: evaluateEntity errors) is logged and the frame is
  // skipped, so the loop is never killed by it.
  const publish = (nowMs: number, gridChanged: boolean): void => {
    syncControls();
    tick.frame = state.frame;
    tick.playing = state.playing;
    tick.nowMs = nowMs;
    tick.gridChanged = gridChanged;
    try {
      onChange(tick);
    } catch (e) {
      console.error('Timeline: drawing a frame failed and the frame was skipped.', e);
    }
  };

  // --- the animation-frame loop: runs only while playing -----------------------------------
  let rafId = 0;
  let lastTimestamp = -1; // -1: no timestamp yet since play started

  const stopLoop = (): void => {
    if (rafId !== 0) window.cancelAnimationFrame(rafId);
    rafId = 0;
    lastTimestamp = -1;
  };

  // Created once. The only reads of the clock in the loop are the timestamp argument.
  const loop = (timestamp: number): void => {
    rafId = 0;
    if (!state.playing) {
      lastTimestamp = -1;
      return;
    }
    const elapsedMs = lastTimestamp < 0 ? 0 : Math.max(0, timestamp - lastTimestamp);
    lastTimestamp = timestamp;
    const before = state.frame;
    state = stepPlayback(state, elapsedMs, lastFrame); // one small object per step (the pure API returns a new one)
    const stopped = !state.playing;
    if (state.frame !== before || stopped) publish(timestamp, stopped);
    if (state.playing) {
      rafId = window.requestAnimationFrame(loop);
    } else {
      lastTimestamp = -1;
    }
  };

  // --- user actions ------------------------------------------------------------------------
  const pauseNow = (): void => {
    state = pausePlayback(state);
    stopLoop();
    publish(performance.now(), true);
  };

  // The Play button and the Space key (task 37.2) both come here.
  const togglePlay = (): void => {
    if (state.playing) {
      pauseNow();
      return;
    }
    state = playPlayback(state, lastFrame); // the only place playback starts
    lastTimestamp = -1;
    rafId = window.requestAnimationFrame(loop);
    publish(performance.now(), true);
  };
  playButton.addEventListener('click', togglePlay);

  // Moves to a frame and pauses (it never starts playback). Scrubbing, the step buttons and the keyboard
  // (task 37.2) all come here. The frame is clamped to the shot and rounded by seekPlayback; a value that is
  // not a finite number is ignored (design: error handling for the scrub value).
  const seekNow = (frame: number): void => {
    stopLoop();
    state = pausePlayback(seekPlayback(state, frame, lastFrame));
    publish(performance.now(), true);
  };

  // The step buttons take the same path as the Left and Right keys: one frame, then pause.
  backButton.addEventListener('click', () => seekNow(state.frame - 1));
  forwardButton.addEventListener('click', () => seekNow(state.frame + 1));

  slider.addEventListener('input', () => {
    let frame: number;
    try {
      frame = scrubToFrame(slider.valueAsNumber, lastFrame);
    } catch {
      return;
    }
    seekNow(frame);
  });

  // --- the pointer on the filmstrip (task 36.4.5c) -------------------------------------------
  // The slider takes no pointer events, so the pointer is handled here. The rectangle of the filmstrip is read when
  // the pointer enters or presses (not on every move), and the frame under the pointer is the pure frameAtPosition.
  let rectLeft = 0;
  let rectWidth = 0;
  let pressed = false;
  let dragging = false;
  let pressX = 0;
  let suppressClick = false;

  const refreshRect = (): void => {
    const rect = filmstrip.getBoundingClientRect();
    rectLeft = rect.left;
    rectWidth = rect.width;
  };

  const showHover = (frame: number): void => {
    if (trackWidth <= 0 || frame === hoverFrame) return;
    hoverFrame = frame;
    hoverLine.style.transform = headTransforms[frame]; // the same prebuilt strings as the playhead and its pill
    hoverPill.style.transform = pillTransforms[frame];
    hoverPill.textContent = texts.pill[frame];
    hoverLine.hidden = false;
    hoverPill.hidden = false;
    updateLabels(pillLefts[state.frame]);
  };

  const hideHover = (): void => {
    if (hoverFrame === NOT_SHOWN) return;
    hoverFrame = NOT_SHOWN;
    hoverLine.hidden = true;
    hoverPill.hidden = true;
    updateLabels(pillLefts[state.frame]);
  };

  const frameAtPointer = (clientX: number): number => frameAtPosition(clientX - rectLeft, rectWidth, lastFrame);

  filmstrip.addEventListener('pointerenter', refreshRect);
  filmstrip.addEventListener('pointerdown', (event: PointerEvent) => {
    if (event.button !== 0) return;
    refreshRect();
    pressed = true;
    dragging = false;
    suppressClick = false; // a new press clears the "the last drag already used its click" flag
    pressX = event.clientX;
  });
  filmstrip.addEventListener('pointermove', (event: PointerEvent) => {
    if (rectWidth <= 0 || !Number.isFinite(event.clientX)) return;
    if (pressed) {
      // A press that moves more than 4 px is a drag: capture the pointer now (not at the press, so that a plain
      // click still reaches the picture button) and scrub.
      if (!dragging && dragExceedsThreshold(pressX, event.clientX)) {
        dragging = true;
        filmstrip.setPointerCapture(event.pointerId);
        hideHover();
      }
      if (dragging) {
        const frame = frameAtPointer(event.clientX);
        if (frame !== state.frame) seekNow(frame);
      }
      return;
    }
    if (event.pointerType === POINTER_MOUSE || event.pointerType === POINTER_PEN) showHover(frameAtPointer(event.clientX));
  });
  const endPress = (event: PointerEvent): void => {
    if (dragging) {
      suppressClick = true; // the click that follows the end of a drag must not seek to a picture
      if (filmstrip.hasPointerCapture(event.pointerId)) filmstrip.releasePointerCapture(event.pointerId);
    }
    pressed = false;
    dragging = false;
  };
  filmstrip.addEventListener('pointerup', endPress);
  filmstrip.addEventListener('pointercancel', (event: PointerEvent) => {
    endPress(event);
    suppressClick = false; // a cancelled press is not followed by a click
  });
  filmstrip.addEventListener('pointerleave', () => {
    if (!pressed) hideHover();
  });
  filmstrip.addEventListener(
    'click',
    (event: Event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.stopPropagation();
      event.preventDefault();
    },
    true,
  );

  return {
    frame(): number {
      return state.frame;
    },
    lastFrame(): number {
      return lastFrame;
    },
    togglePlay,
    seekTo(frame: number): void {
      if (!Number.isFinite(frame)) return;
      seekNow(frame);
    },
    isPlaying(): boolean {
      return state.playing;
    },
    pause(): void {
      if (!state.playing) return;
      pauseNow();
    },
    setShot(shotLengthFrames: number, nextFindings: readonly Finding[]): void {
      const nextLast = lastFrameOf(shotLengthFrames); // throws before anything changes
      stopLoop();
      lastFrame = nextLast;
      texts = buildTimeTexts(shotLengthFrames);
      findings = nextFindings;
      state = seekPlayback(pausePlayback(state), state.frame, lastFrame);
      slider.max = String(lastFrame);
      layoutAll(); // ruler, marks, playhead and pill for the new shot; draws the frame text again
    },
    dispose(): void {
      stopLoop();
      observer.disconnect();
      container.replaceChildren();
    },
  };
}
