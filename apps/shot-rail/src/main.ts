// Entry point (task 29.1, extended by task 34.1): a 16:9 frame with a ground grid, seen through the main
// camera of the first sample shots, a lens menu so the field of view can be checked, and the Timeline.
// The Timeline decides which displayed frame is shown; the main view, the car, the overview and the grid
// all follow it.

import { LENS_KEY_STEP_RATIO } from './logic/constants.js';
import { customShotName } from './logic/capture-name.js';
import { DEFAULT_ROAD_POINTS } from './logic/default-road.js';
import { lensAfterWheel, stepLens } from './logic/lens-zoom.js';
import { motionCheckFailureOf } from './logic/motion-check-model.js';
import { SAMPLE_SHOTS } from './logic/samples.js';
import { MEASURE_TERMS } from './logic/term-text.js';
import { createAboutPanel } from './view/about-panel.js';
import { createCapture } from './view/capture.js';
import { CameraRig } from './view/camera-rig.js';
import type { RigSettings } from './view/camera-rig.js';
import { createAuxRenderer } from './view/aux-renderer.js';
import { createCoverageGrid } from './view/coverage-grid.js';
import type { CoverageGrid } from './view/coverage-grid.js';
import { mainCameraMessage, planMainChange } from './view/coverage-grid-rules.js';
import type { GridMode } from './view/coverage-grid-rules.js';
import { createControls } from './view/controls.js';
import type { Controls } from './view/controls.js';
import { keyHint, settingsChangedMessage, withAddedCamera, withKeyHint, withShotType } from './view/controls-rules.js';
import { createGuideToggle, createGuidesOverlay } from './view/guides-view.js';
import { createHints } from './view/hints.js';
import { createKeyboard } from './view/keyboard.js';
import { nextLensPreset, nextShotType } from './view/keyboard-rules.js';
import { applyLayout } from './view/layout.js';
import { stageCaptionText } from './view/layout-rules.js';
import { createMainView } from './view/main-view.js';
import { createMotionCheck } from './view/motion-check.js';
import type { MotionCheck } from './view/motion-check.js';
import { createMotionPreference } from './view/motion-preference-view.js';
import { createReadout } from './view/readout.js';
import type { Readout } from './view/readout.js';
import { createSamplesMenu } from './view/samples-menu.js';
import {
  STARTUP_SAMPLE_INDEX,
  sampleKeptMessage,
  sampleLoadedMessage,
  sampleToSettings,
} from './view/samples-menu-rules.js';
import { createStageOverview } from './view/stage-overview.js';
import type { StageOverview } from './view/stage-overview.js';
import { createShotStrip } from './view/shot-strip.js';
import type { ShotStrip } from './view/shot-strip.js';
import { createSubjectView } from './view/subject-view.js';
import { createTimeline } from './view/timeline.js';
import type { TimelineTick } from './view/timeline.js';

const MODE_CHANGED_MESSAGE = 'Angle mode: place cameras. Move mode: choose the shot type and length.';
const GRID_MOVE_MESSAGE = 'Camera views are shown in Angle mode (key A).';
const NO_SLOT_MESSAGE_PREFIX = 'There is no camera in slot';
const SHOT_CHANGED_PREFIX = 'The change could not be applied';

function start(): void {
  createMotionPreference(); // reduced motion (task 49.1): sets data-reduced-motion on <html> and follows the system setting
  applyLayout(); // region messages, term titles and the focus hint line (task 36.1)
  // The About panel (task 42.1): the About button opens it, and so does the ? key (through the keyboard below).
  // Created before the early returns below, so the limits can be read even when WebGL or the rig fails.
  // It fills its text once here and is never touched per frame.
  const aboutPanel = createAboutPanel();
  const stage = document.getElementById('stage');
  const timelineBox = document.getElementById('timeline');
  const status = document.getElementById('status');
  if (stage === null || timelineBox === null || status === null) {
    throw new Error('index.html is missing #stage, #timeline or #status');
  }

  // The app starts with the first sample (task 40.1): one camera, the main camera, paused at frame 0.
  const sample = SAMPLE_SHOTS[STARTUP_SAMPLE_INDEX];
  const settings: RigSettings = sampleToSettings(sample, DEFAULT_ROAD_POINTS, 'car');

  const view = createMainView(stage);
  if (view === null) return;

  const guidesBox = document.getElementById('guides');
  if (guidesBox !== null) {
    // The labels are plain; the row has no room for key chips (about 238 px of text against 218 px of rail), so the
    // key is in the tooltip, which the Hint line copies (Requirement 18.2; design R3 fallback).
    const thirdsInput = createGuideToggle(
      guidesBox,
      'guide-thirds',
      'Thirds',
      withKeyHint(MEASURE_TERMS.thirdsGuide.text, keyHint('toggle-thirds')),
    );
    const safeAreaInput = createGuideToggle(
      guidesBox,
      'guide-safe',
      'Safe area',
      withKeyHint(MEASURE_TERMS.safeAreaGuide.text, keyHint('toggle-safe-area')),
    );
    createGuidesOverlay(stage, { thirdsInput, safeAreaInput });
  }

  const rig = new CameraRig();
  rig.setSettings(settings);
  const outcome = rig.tick();
  if (outcome === null || !outcome.ok) {
    status.textContent = `The camera move could not be built: ${outcome?.message ?? 'no settings'}`;
    return;
  }

  const subjectView = createSubjectView(settings.road.points);
  view.addObject(subjectView.object);

  // The overview and the grid share one auxiliary renderer; each copies its image out right after it draws.
  const overviewBox = document.getElementById('overview');
  const gridBox = document.getElementById('grid');
  let overview: StageOverview | null = null;
  let grid: CoverageGrid | null = null;
  let strip: ShotStrip | null = null; // the Shot_Strip (task 44.3); drawn from applyMainLens only (after the first draw)
  let current: RigSettings = settings;
  let lastGridDrawMs = 0;
  let mode: GridMode = 'angle'; // decides which control panels are shown, and the grid draws in Angle mode only
  let controls: Controls | null = null;
  let readout: Readout | null = null; // created once the Timeline exists (task 38.1)
  let mainLensMm: number = sample.placement.lensMm; // the main camera's lens; applyMainLens keeps it current
  let motionCheck: MotionCheck | null = null; // created after the readout (task 39.1); updated after each re-bake only
  let shotName: string = sample.name; // the name of the last loaded sample; Capture puts it in the file name (task 45.1)

  // Names the shot after the time of the change (requirements 13.6).
  const markShotEdited = (): void => {
    shotName = customShotName(new Date());
  };

  // The caption over the main view reads "Main camera view · cam-1" with the id of the main camera. It is written again
  // whenever the main camera may have changed (a tile, a chip or a key, a sample, a removed camera), and only when it differs.
  const stageCaption = document.getElementById('stage-caption');
  const showStageCaption = (): void => {
    if (stageCaption === null) return;
    const text = stageCaptionText(current.mainCameraId);
    if (stageCaption.textContent !== text) stageCaption.textContent = text;
  };
  showStageCaption();

  // Draws everything at the Timeline's displayed frame. Evaluates baked data only; it never bakes.
  // Created once. While playing the grid is redrawn at 10 Hz (shouldRenderGrid); every other change redraws it.
  const showAt = (tick: Readonly<TimelineTick>): void => {
    view.showFrame(rig, current.mainCameraId, tick.frame);
    subjectView.showFrame(rig, tick.frame);
    if (overview !== null) overview.showFrame(rig, tick.frame);
    // The readout is cheap and writes text only when a shown value changes, so it follows every frame
    // (up to 30 a second while playing) and not only the grid's 10 Hz redraw.
    if (readout !== null) readout.show(rig, current.mainCameraId, mainLensMm, tick.frame);
    if (
      grid !== null &&
      grid.render(rig, tick.frame, mode, tick.gridChanged, tick.playing, tick.nowMs - lastGridDrawMs)
    ) {
      lastGridDrawMs = tick.nowMs;
    }
  };

  // Starts paused at frame 0 and never starts by itself (requirements 11.13, 11.14).
  const timeline = createTimeline(timelineBox, {
    rig,
    shotLengthFrames: settings.shotLengthFrames,
    findings: rig.findingsForMain(),
    onChange: showAt,
  });
  subjectView.showFrame(rig, timeline.frame());

  readout = createReadout(document.getElementById('readout-column'));
  if (readout !== null) readout.show(rig, current.mainCameraId, mainLensMm, timeline.frame());

  // The Motion_Check_Button and its popover go in the Status_Block (task 36.4.6b). Activating a finding calls the
  // Timeline's seekTo, which pauses and never starts playback.
  motionCheck = createMotionCheck(document.getElementById('motion-check-box'), {
    onActivate: (frame: number) => timeline.seekTo(frame),
  });
  if (motionCheck !== null) motionCheck.update(rig.findingsForMain(), motionCheckFailureOf(outcome.message));

  // Applies a lens to the main camera: the view, `current` (a new camera object; the rig's settings are not
  // touched and nothing is re-baked, because the lens does not change the move), the grid tile, and the lens
  // controls (the preset squares and the slider). A lens that is not a preset shows "Custom · N mm" beside the
  // Lens header.
  const applyMainLens = (mm: number): void => {
    const mainId = current.mainCameraId;
    view.setLensMm(mm);
    current = { ...current, cameras: current.cameras.map((c) => (c.id === mainId ? { ...c, lensMm: mm } : c)) };
    mainLensMm = mm;
    // The frame is clamped to the current shot: after a re-bake with a shorter shot the Timeline has not
    // been told yet (setShot comes after this call), so its frame may be past the new last frame.
    if (readout !== null) {
      readout.show(rig, mainId, mm, Math.min(timeline.frame(), current.shotLengthFrames - 1));
    }
    if (grid !== null) {
      grid.setLensMm(mainId, mm);
      grid.render(rig, timeline.frame(), mode, true, false, 0);
    }
    // Every shot, main camera and lens change comes through here (applySettings, onSelect, the lens menu,
    // the slider, the wheel and the keys), so this is the only place the Shot_Strip is redrawn after its first draw.
    if (strip !== null) strip.render(rig, mainId, mm, current.shotLengthFrames);
    // The preset squares, the "Custom · N mm" text and the slider are shown by the controls (36.4.3b).
    if (controls !== null) controls.setLens(mm);
    // Every change to the picture (shot, main camera, lens) comes through here; a loaded sample then sets its
    // own name again after applySettings returns.
    markShotEdited();
  };

  // A tile click or Enter asks for a new Main_Camera. Only the main camera can be a rail shot
  // (scene-set.ts), so planMainChange converts any other push-in or crane camera to orbit and the
  // status line says so. If the rig cannot build the new set, the old settings are restored.
  // This is a re-bake, so playback is paused first (the rig also sets its own playing flag to false).
  const onSelect = (id: string): void => {
    if (id === current.mainCameraId) return;
    timeline.pause();
    const plan = planMainChange(current.cameras, id);
    const next: RigSettings = { ...current, mainCameraId: id, cameras: plan.cameras };
    rig.setSettings(next);
    const result = rig.tick();
    if (result === null || !result.ok) {
      status.textContent = `${id} could not be made the main camera: ${result?.message ?? 'no settings'}`;
      rig.setSettings(current); // the pending settings must not stay on the failed ones
      rig.tick();
      return;
    }
    current = next;
    showStageCaption();
    // planMainChange gives '' when no camera was converted: say which camera is main instead of leaving the line blank.
    status.textContent = mainCameraMessage(id, plan.message);
    const camera = next.cameras.find((c) => c.id === id);
    if (camera !== undefined) applyMainLens(camera.lensMm); // the new main camera's own lens
    timeline.setShot(next.shotLengthFrames, rig.findingsForMain()); // pauses, new marks; the frame is kept
    if (motionCheck !== null) motionCheck.update(rig.findingsForMain(), motionCheckFailureOf(result.message));
    const frame = timeline.frame();
    view.showFrame(rig, id, frame);
    if (overview !== null) {
      overview.setLayout(rig, next);
      overview.showFrame(rig, frame);
    }
    if (grid !== null) {
      grid.setMain(id);
      grid.render(rig, frame, mode, true, false, 0);
    }
    if (controls !== null) controls.show(current);
  };

  // Applies new settings from the controls (task 37.1). Pauses first, re-bakes through the rig, then
  // redraws everything. `next` was built from `current`, which carries the zoomed lens, so a zoom is kept.
  // Returns false and restores the old settings when the rig cannot build the new set. Never starts playback.
  const applySettings = (next: RigSettings, message: string): boolean => {
    timeline.pause();
    rig.setSettings(next); // marks the rig dirty
    const result = rig.tick();
    if (result === null || !result.ok) {
      status.textContent = `${SHOT_CHANGED_PREFIX}: ${result?.message ?? 'no settings'}`;
      rig.setSettings(current); // the pending settings must not stay on the failed ones
      rig.tick();
      return false;
    }
    // A caller that has no message of its own (a placement field, the Shot_Length field, a Shot_Type square) passes '': the
    // line then states the new value, worked out against the settings before this change, instead of going blank.
    const stated = message === '' ? settingsChangedMessage(current, next) : message;
    current = next;
    showStageCaption(); // the main camera may have changed (a sample, a removed camera)
    status.textContent = result.message === null ? stated : `${stated} ${result.message}`.trim();
    if (grid !== null) {
      grid.setLayout(next);
      grid.setMain(next.mainCameraId);
    }
    timeline.setShot(next.shotLengthFrames, rig.findingsForMain()); // pauses, new marks; the frame is kept
    if (motionCheck !== null) motionCheck.update(rig.findingsForMain(), motionCheckFailureOf(result.message));
    const frame = timeline.frame();
    const main = next.cameras.find((c) => c.id === next.mainCameraId);
    if (main !== undefined) applyMainLens(main.lensMm); // view, lens menu, slider and a grid redraw
    view.showFrame(rig, next.mainCameraId, frame);
    subjectView.showFrame(rig, frame);
    if (overview !== null) {
      overview.setLayout(rig, next);
      overview.showFrame(rig, frame);
    }
    if (controls !== null) controls.show(current);
    return true;
  };

  // The "Add camera" tile of the Camera views (task 36.4.7a): the same rule and the same path as the Add chip in the
  // left rail. At the limit nothing is added and the status line says why.
  const onAddCamera = (): void => {
    const result = withAddedCamera(current);
    if (!result.ok) {
      status.textContent = result.message;
      return;
    }
    applySettings(result.settings, result.message);
  };

  const stripBox = document.getElementById('strip');
  if (overviewBox !== null || gridBox !== null || stripBox !== null) {
    const aux = createAuxRenderer();
    if (aux.renderer === null) {
      const text = `could not start: this browser could not create a WebGL context (${aux.reason}).`;
      if (overviewBox !== null) overviewBox.textContent = `The overview ${text}`;
      if (gridBox !== null) gridBox.textContent = `The grid ${text}`;
      if (stripBox !== null) stripBox.textContent = `The shot strip ${text}`;
    } else {
      if (overviewBox !== null) {
        overview = createStageOverview(overviewBox, aux.renderer, settings.road.points);
        if (overview !== null) {
          overview.setLayout(rig, settings);
          overview.showFrame(rig, timeline.frame());
        }
      }
      if (gridBox !== null) {
        grid = createCoverageGrid(gridBox, aux.renderer, settings.road.points, onSelect, onAddCamera);
        grid.setLayout(settings);
        grid.render(rig, timeline.frame(), mode, true, false, 0);
      }
      if (stripBox !== null) {
        // The Timeline exists here. A picture click seeks (pauses, never starts playback).
        strip = createShotStrip(stripBox, aux.renderer, settings.road.points, (frame: number) => timeline.seekTo(frame));
        strip.render(rig, current.mainCameraId, mainLensMm, current.shotLengthFrames); // the first draw
      }
    }
  }

  view.setLensMm(sample.placement.lensMm);
  view.showFrame(rig, current.mainCameraId, timeline.frame());

  // Switches the mode: the Angle and Move buttons and the A and M keys all come here (the tabs are set too,
  // which does nothing when the click already set them). The mode also decides which control panels are shown.
  // Move mode hides the tiles (their DOM is kept) and shows GRID_MOVE_MESSAGE; Angle mode shows the tiles
  // again and redraws them at once (changed = true), so a tile built or left stale while hidden is never seen.
  const gridMoveMessage = document.getElementById('grid-move-message');
  if (gridMoveMessage !== null) gridMoveMessage.textContent = GRID_MOVE_MESSAGE;
  const hints = createHints(); // first-time mode hints (task 41.1); shown on a mode change, never per frame
  const applyMode = (next: GridMode): void => {
    mode = next;
    if (hints !== null) hints.show(next);
    status.textContent = MODE_CHANGED_MESSAGE;
    if (controls !== null) controls.setMode(next);
    if (grid !== null) {
      grid.setVisible(next === 'angle');
      if (gridMoveMessage !== null) gridMoveMessage.hidden = next === 'angle';
      grid.render(rig, timeline.frame(), mode, true, false, 0); // draws in Angle mode only (shouldRenderGrid)
    }
  };

  // The controls panel (task 37.1). Edits start from `current`, never from the rig's own copy.
  const controlsTop = document.getElementById('controls-top');
  const controlsAfterLens = document.getElementById('controls-after-lens');
  const lensField = document.getElementById('lens-field');
  if (controlsTop !== null && controlsAfterLens !== null && lensField !== null) {
    controls = createControls({
      topBox: controlsTop,
      afterLensBox: controlsAfterLens,
      lensField,
      mode,
      getSettings: () => current,
      onChange: applySettings,
      onSelectCamera: onSelect,
      onLens: applyMainLens,
      onMode: applyMode,
      onRefuse: (message: string) => {
        status.textContent = message;
      },
    });
  }

  // The samples menu (task 40.1). Loading builds new settings from the sample (nothing is changed in `current`;
  // the Road and the subject in use are kept) and goes through applySettings, which pauses, re-bakes, restores
  // the old settings on failure, and redraws everything including the lens. The Timeline then goes to frame 0,
  // which pauses and never starts playback (applySettings keeps the old frame, a sample starts at frame 0).
  const samplesBox = document.getElementById('samples-box');
  if (samplesBox !== null) {
    createSamplesMenu(samplesBox, {
      samples: SAMPLE_SHOTS,
      initialIndex: STARTUP_SAMPLE_INDEX,
      onLoad: (index: number): boolean => {
        const chosen = SAMPLE_SHOTS[index];
        const next = sampleToSettings(chosen, current.road.points, current.subjectKind);
        if (!applySettings(next, sampleLoadedMessage(chosen))) return false;
        shotName = chosen.name;
        timeline.seekTo(0);
        return true;
      },
      // More than one camera: the menu asks before it replaces them (Requirements 10.8 to 10.12).
      getCameraCount: () => current.cameras.length,
      onKeep: (cameraCount: number) => {
        status.textContent = sampleKeptMessage(cameraCount);
      },
    });
  }
  status.textContent = sampleLoadedMessage(sample);
  if (hints !== null) hints.show(mode); // the starting mode (Angle) opens for the first time

  // Capture (task 45.1): the Capture button and the C key. It reads the Timeline's frame and the shot name at
  // the moment of capture; it never pauses, starts or seeks, and writes only to the status line.
  const captureTool = createCapture({
    view,
    getShotName: () => shotName,
    getFrame: () => timeline.frame(),
    onStatus: (message: string) => {
      status.textContent = message;
    },
  });

  // The keyboard (task 37.2). Every handler takes the same path as the control it stands for.
  const mainCamera = (): RigSettings['cameras'][number] | undefined =>
    current.cameras.find((c) => c.id === current.mainCameraId);
  createKeyboard({
    timeline,
    onMode: applyMode,
    onSelectSlot: (index: number) => {
      const camera = current.cameras[index];
      if (camera === undefined) {
        status.textContent = `${NO_SLOT_MESSAGE_PREFIX} ${index + 1}.`;
        return;
      }
      onSelect(camera.id);
    },
    onCycleLens: () => {
      const main = mainCamera();
      if (main === undefined) return;
      const mm = nextLensPreset(main.lensMm);
      applyMainLens(mm);
      status.textContent = `Lens: ${Math.round(mm)} mm.`;
    },
    onZoom: (direction: 1 | -1) => {
      const main = mainCamera();
      if (main === undefined) return;
      const mm = stepLens(main.lensMm, direction, LENS_KEY_STEP_RATIO);
      applyMainLens(mm);
      status.textContent = `Lens: ${Math.round(mm)} mm.`;
    },
    onCycleShotType: () => {
      const main = mainCamera();
      if (main === undefined) return;
      const nextType = nextShotType(main.shotType);
      const changed = withShotType(current, main.id, nextType);
      applySettings(changed.settings, `Shot type: ${nextType}.`); // pauses first, then re-bakes
    },
    onOpenAbout: () => {
      if (aboutPanel !== null) aboutPanel.open();
    },
    onCapture: () => captureTool.capture(),
  });

  // Wheel over the main view zooms the lens (task 34.3). It never touches the frame or playback.
  stage.addEventListener(
    'wheel',
    (event: WheelEvent) => {
      event.preventDefault();
      const main = current.cameras.find((c) => c.id === current.mainCameraId);
      if (main === undefined) return;
      applyMainLens(lensAfterWheel(main.lensMm, event.deltaY));
    },
    { passive: false },
  );
}

start();
