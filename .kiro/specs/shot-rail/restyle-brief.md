# Brief: Shot Rail restyle (interface design pass and the Spark car)

Written by the Reviewer for Kiro, with the User's decisions. It is a brief, not a spec. It is the result of task 36.3 and the input for 36.4.
Status: FINAL for the design, 2026-12-01. If anything here is unclear or conflicts with the repository, stop and ask before building on it.

Pictures (saved next to this file in `.kiro/specs/shot-rail/restyle/`; look at them first):
- `L1-H.png` Angle mode at 1366 px wide, `L1-H-move.png` Move mode at 1366, `L1-H-1280.png` Angle mode at 1280.
- `spark-reference.png` (the car from four sides) and `spark-nose.png` (close-up of the front lights).
The pictures are illustrative renders made outside the app. They show the intended look, spacing and states. They are not pixel-exact, and their numbers (Readout values, findings) are examples.

## 1. Scope and rules

- This is a restyle. It changes the stylesheet, `index.html`, the view code in `src/view/` and the car. It does NOT change `src/logic/` (the constants `CAR_HALF_EXTENT_X/Y/Z` and `SUBJECT_CENTRE_HEIGHT` stay as they are), and the pure rules keep their tests. New pure rules get new tests.
- No new dependency, no font file, no image or icon from outside the repository. Icons are drawn in code (inline SVG, strokes of `currentColor`). Keep the system font stack.
- The Requirement 1.6 and 1.7 limits apply to files outside `apps/shot-rail/` and `.kiro/specs/shot-rail/`. Changing files that the Shot Rail spec itself created is allowed. Amendment A1 below makes that wording clear.
- One change group at a time (section 8). After each group: give the User the exact commands (`npm.cmd test`, `npm.cmd run build`), ask for the pasted output, and say what was NOT tested (the look in a real browser).
- Icon-only buttons (step back, play or pause, step forward, the x on camera chips) have an accessible name and a tooltip that includes the key where there is one ("Play (Space)", "Step back (Left arrow)", "Step forward (Right arrow)"). The x on a camera chip has no key; its name and tooltip are "Remove cam-2". The Hint line repeats the name, and the key where there is one, on hover and focus. The User chose this instead of a visible label and key on each (amendment A14).
- Real data: every number in the pictures that is not a constant of the app (bearing 20, height 3.0, and so on) is a sample.

## 2. Colours (L1-H, Halloween black with orange)

Surface and text tokens (name: value):
- page `#0e0f11`, panel `#17181a`, view `#1d1f21` (the 3D views), control `#232527`, line `#303235`, strong `#6b6e73` (input and off-square borders), text `#f2f2f1`, muted `#b0b2b5`.
Accent tokens:
- accent `#ff8a1f` (lines, rings, markers), gradient 145 degrees `#ffa62e` to `#ff7a0d` (55%) to `#f26200`, used for every filled active control, accent text `#ffa24d`, text and icons on orange `#240d00`, glow `0 6px 16px rgba(255,122,20,.30)` plus an inner top highlight `inset 0 1px 0 rgba(255,255,255,.35)`.
- warning `#ff5c7a` (pink-red). It replaces the old amber `#ffb000`, which looked the same as the new orange. It is used only for Motion check and findings, always with a text label.
- Selected tint (chips, tiles): accent at 18% over the panel (`color-mix`).
- Caption backgrounds: page colour at 88% opacity.
- Focus ring: 2 px `text` colour with a 2 px offset (so it sits on the panel, not on the orange).
3D stage colours (for `main-view`, `aux-renderer`, `coverage-grid`, `shot-strip`, `stage-overview`): scene background = view; ground grid lines = line; grid centre line = strong; road `#323436` (view mixed 10% toward text); road centre line `#a1a2a2` (view mixed 62% toward text); the main camera marker in the overview = accent; other cameras = muted; the car marker = text.
Changed 4 December 2026 (task 59): the stage colours are now their own values, not aliases of the interface colours: stage background `#12213a`, grid lines `#223a5e`, grid centre line `#4a6a9a`, road `#4a5a7a`, road centre line `#d5dae3`. Road against stage is 2.33. The interface colours above are unchanged.
Contrast, computed on 1 December 2026 (WCAG 2): text/panel 15.86, text/page 17.12, text/control 13.73, text/view 14.76, muted/panel 8.36, muted/page 9.02, muted/view 7.78, muted/control 7.24, accent text/panel 8.91, accent text/selected tint 6.51, text on orange 9.49 / 7.10 / 5.76 (the three gradient stops), warning/panel 5.98, warning/page 6.45. Non-text: accent/panel 7.54, strong/panel 3.47, strong/control 3.01, orange fill/panel 6.80, text/panel (focus ring) 15.86. Add these pairs to `TEXT_PAIRS` and `NON_TEXT_PAIRS` in `palette.ts` and keep the contrast test (Requirement 19.2) passing. Old colours that no longer exist (`FOCUS_RING` teal, `MAIN_CAMERA` teal, `WARNING` amber, `CAR_*` red set) are replaced, not kept.

## 3. Layout (CSS px)

Budget: 1366 x 640 usable (assumed from a 1366 x 768 laptop after browser and taskbar; NOT measured) and 1280 x 640 as the fallback (the app may only get 1280 px of width). Page margin and all gaps 12. Panels: `panel` background, 1 px `line` border, radius 12, padding 12.
- Left rail (Controls): 244 wide, full height (616).
- Right rail: 280 wide, full height, three panels: Camera views (natural height, 283), Stage overview (takes the rest, 159), Readout (natural height, 150).
- Centre column: width = page width minus 572. Main view = that width at 16:9 (794 x 446 at 1366; 708 x 398 at 1280), radius 12, 2 px accent border.
- Timeline panel directly under the main view: height = filmstrip height + 42, full centre width.
- Filmstrip height = the larger of 54 and the biggest value up to 70 that still fits: `min(70, 628 - (12 + mainHeight + 12) - 42 - 10 - 52)` (54 at 1366, 70 at 1280).
- Status block under the Timeline, 10 px below it, two lines (about 52 px): line 1 Status text and the Motion check button; line 2 the Hint on one line with an ellipsis.
- Put this sizing in a pure rule (for example in `layout-rules.ts`) with tests for 1366, 1280 and a width in between. Widths below 1280 and heights below 640 are out of scope (the page may scroll there).
- The left rail has only 1 px spare at 640 px high in Angle mode. Do not add height to it.

## 4. Left rail components (Angle mode)

Order: header "Controls"; Sample shot (label + select); Angle / Move; "Cameras" header and chips; "Placement of cam-1" header and three fields; "Lens" header, presets, slider; Thirds and Safe area; the Capture and About dock. Gap between items 6 (changed from 7 on 1 December so the 24 px slider fits).
- Labels: section headers 12 px, uppercase, 600, letter-spacing .08em, muted. Body text 14 px.
- Select and number fields: height 32, radius 8, `control` background, 1 px `strong` border. Numbers right-aligned, field width 96.
- Mode control (Angle / Move): segmented control. Container `view` background, 1 px `line`, radius 14, padding 4, two equal buttons 34 high, radius 10. Active button: gradient fill, `onacc` text, weight 700, glow. Inactive: no fill, muted text. Each button shows its key (A, M) in a small chip.
- Lens presets (24, 35, 50, 85): four equal squares in a container like the mode control (gap 6). Inactive square: `control` fill, muted text. Active square: gradient, `onacc`, 700. Under it a native range input, accent colour, 24 high (Requirement 17.14; the pictures show 20).
- Thirds and Safe area: check squares. A 32 x 32 square, radius 10, then the label. On: gradient fill and a dark check mark (stroke 2.4). Off: `control` fill, 1 px `strong` border, muted check mark (stroke 1.75). The check mark is shown in both states (as in the reference design); the control stays a native checkbox, so the state is announced natively (decision of 1 December; the design keeps `guides-view.ts` unchanged). 16 px between the two.
- Camera chips: grid of 3 columns (gap 6 and 4), each chip 32 high, radius 8, `control` fill, 1 px `line`. The chip shows the ID only (`cam-1`). Non-main chips have a 24 px wide remove button (x icon, accessible name "Remove cam-2"). Active chip: selected tint, 1 px accent border, accent text, weight 600. "Add" chip: dashed 1 px `strong` border, plus icon. Empty slots: dashed `line`. Six slots in total.
- Dock (bottom of the rail, pushed down): two round icon buttons with the label under each, 22 px apart.
  - Capture: 44 px circle, gradient fill, `onacc` icon (four corner brackets and a centre dot, drawn in code, stroke 1.6), a 3 px gap in the panel colour then a 1.5 px ring in accent at 70%, glow. Label "Capture" in accent text, weight 600, followed by the key chip `C`. This is the "active" look of the reference design's round icon buttons.
  - About: 44 px circle, `control` fill, 1 px `line` border, text-colour icon (a circle with an "i"), label "About" in muted. It replaces the old "?" button. Its accessible name is "About".
  - Both are real `<button>` elements and keep their keys and tooltips.

## 5. Left rail in Move mode

Mode control with Move active; then the line "Main camera: cam-1" (14 px muted, the id in text colour, 600); header "Shot type" and a 2 x 2 grid of the same square buttons as the lens presets (Push-in, Orbit, Tracking, Crane; the active one in gradient); header "Shot length", a "Frames" number field and one muted 13 px line "Whole number from 60 to 600. 240 frames last 8 s." (the seconds value follows the field); Thirds and Safe area; the dock. The Camera views panel shows only the line 'Camera views are shown in Angle mode (key A).' (Requirement 7.1) and the Stage overview takes the freed height. Wording of existing messages does not change.

## 6. Centre and right components

- Transport (left of the Timeline panel, 132 wide): step back (34 px circle, 1 px `strong` border, no fill), play (46 px circle, `control` fill, 1 px text-colour border, plus a 3 px panel-colour gap and a 1 px `line` ring), step forward (34 px). Icons 16 px (play 20). Under them the time readout in a pill: "96 / 239 . 3.20 s" (12 px, muted, 1 px `line`, radius 999). The play button swaps to a pause icon while playing. No capsule around the three buttons.
- Filmstrip (Requirement 12 is merged into the Timeline): six pictures side by side, 2 px gaps, outer radius 10, sharing one invisible native range input laid over them for pointer, keyboard and screen reader scrubbing (Requirement 11.3). Each picture shows a frame-number chip in its bottom-left corner (12 px text, page colour at 88%, radius 4, 5 px side padding). The six frames are spread from the first to the last frame: 0, 48, 96, 143, 191, 239 for a shot of 240 frames (round(k * last / 5)). The User chose chips so that Requirement 12.3 stays true. Clicking a picture moves the Timeline to that picture's frame.
- Ruler (22 px, under the filmstrip): a 5 px tick every half second (every 15 frames), a text label every 2 s ("0 s", "2 s"...), 12 px muted. Hide any label that would touch the playhead bubble or the hover pill.
- Playhead: a 2 px accent line from 3 px above the filmstrip down to a pill under it, with a 10 px accent dot (2 px panel ring) at the top. The pill: gradient fill, `onacc` text, 12 px, 600, radius 999, reading "Frame 96 . 3.20 s" (frame number, then seconds with two decimals; the hover pill and the time readout use the same format).
- Hover guide (pointer hover only): a 1 px dashed text-colour line over the filmstrip and an outlined pill (page fill, 1 px `strong`, radius 999) reading "Frame 150 . 5.00 s". Keyboard focus uses the normal focus ring on the range input.
- Finding marks: a 10 px warning-colour diamond on the ruler row at each finding's frame. Each finding is also listed as text in the popover below.
- Status block: "Status" (600) then the message. There is no Undo button: the pictures show one, but the app has nothing to undo and none is built (decision of 1 December). On the right of line 1: the Motion check button, 28 high, radius 8, 1 px warning border, an 8 px warning diamond, the text "Motion check . 2 findings" and a chevron. With no findings the text is "Motion check . no findings", the border is `strong` and there is no diamond.
- Motion check popover (the User chose this): clicking the button opens a non-modal panel above the button, right-aligned, 360 wide, at most 220 high with scroll. It lists each Finding in plain words with its frame and its severity as text ("Warning" or "Note"), each activatable with pointer or keyboard (Requirement 9.3 and 9.4: the Timeline moves to that frame). With no findings it shows the Requirement 9.7 message. The button has `aria-expanded`; Esc and a click outside close the popover and return focus to the button.
- Camera views tiles (right rail): 2 columns of 6 slots, each 72 high, radius 8, 1 px `line`; picture fills the tile; caption strip along the bottom with the ID only ("cam-1"); the Main tile has a 2 px accent border and a "Main" badge (gradient, `onacc`, 12 px, 700, radius 4). "Add camera" tile: dashed `strong`, plus icon and text. Empty slot: dashed `line`. The tile's angle and framing words ("High angle . Medium") go in its accessible name, its tooltip and the Hint line while the tile is hovered or focused (amendment A5).
- Stage overview: the existing top-down 3D view, drawn with the stage colours of section 2. The main camera marker is accent orange with a page-colour ring.
- Readout: four rows always shown (Angle, Framing, Field of view, Distance), label muted left and value right. There is no "More" section and no note, sources or cut-off sentence in the Readout (decision of 2 December): the "Commonly said" notes and their sources are shown in the About panel, and each row's tooltip gives its threshold. In the pictures the Distance row shows 8.5 m (the Straight_Line_Distance for horizontal distance 8.0 and height 3.0).

## 7. The Spark car

Replaces the boxes-and-cylinders car in `subject-view.ts`. A hatchback drawn from shapes in code, no real brand, logo or plate text, no downloaded model. No lights in the scene: the shading is painted into the colours (vertex colours on a `MeshBasicMaterial`), so the About panel line "no lighting" stays true. One merged mesh per car; no per-frame work (Requirement 11.11).
Pictures: `spark-reference.png`, `spark-nose.png`. Units are metres, y = 0 is the ground, the front is +Z, up is +Y. The outer group's origin stays at the centre of the car's box and the inner group is lowered by `SUBJECT_CENTRE_HEIGHT`, as now.
- The car must fit inside the box 1.8 wide (x within plus or minus 0.9), 1.4 high, 4.4 long (z within plus or minus 2.2). The prototype measured |x| 0.89, y up to 1.395, z from -2.17 to 2.171.
- Put the shape data in a pure module (for example `car-profile.ts`: outlines, arch positions, sizes, colours as numbers, no Three.js import) and test it: every point and size stays inside the box; the outlines are in order; the arches fit inside the body outline. The Three.js code builds the mesh from that data.
- Body: the side outline (z, y), drawn as a closed shape and pushed across the car's width of 1.72 with a 0.035 rounded edge: (-2.12,.27) (-2.15,.40) (-2.15,.74) (-2.08,.90) (-1.00,.92) (.90,.92) (1.50,.88) (1.98,.78) (2.14,.64) (2.15,.42) (2.09,.27). Wheel arches cut into the bottom edge: semicircles of radius 0.42 centred at y 0.34 and z +1.3 and -1.3. The body narrows toward both ends: x scale = 1 - 0.09 * smoothstep(|z|, 1.3, 2.15).
- Cabin: outline (.95,.89) (.30,1.38) (-1.60,1.38) (-2.05,1.05) (-2.08,.89), width 1.6, narrowing upward: x scale = 1 - 0.2 * clamp((y - 0.89) / 0.5). Roof faces (normal pointing mostly up) `#232733`; windows `#1b2434`.
- Under the body a dark block 1.1 wide, 0.26 high from z -1.8 to 1.85. Door lines: thin dark bars at z 0.6 and -0.4 on both sides, none over the rear arch. Two small mirrors, a roof-end spoiler lip (1.25 x 0.05 x 0.14, top below y 1.4), rear lower trim and a grille 1.0 wide, 0.17 high on the front.
- Lights lie ON the body surface (thin plates sunk 12 mm into the outline and turned to follow it), never in the air in front of it: headlights `#eaf7ff` (0.40 wide, 0.06 high, centred x +-0.5 on the sloping nose, outer end turned back about 0.13 rad), fog lights `#ffd9a8` (0.14 x 0.07, x +-0.58, on the bumper face), tail lights `#ff4b4b` (0.40 x 0.10, x +-0.48, on the tail), a thin hood line on the hood. The first prototype put the lights in the air, so the right headlight looked detached; check this in every view.
- Wheels: radius 0.34, width 0.22, centres at x +-0.76 and z +-1.3, tyre `#15171d`, side wall `#232731`, rim disc radius 0.25 `#20232c`, five spokes `#d5d9e2`, hub radius 0.05. Keep everything inside |x| 0.9 (the outer face of the rim sits at 0.88).
- Body colour `#ff8a4d`. Against the new road it scores 5.35 on the lit surfaces and about 3.56 on the shaded side. Do not darken it.
Changed 4 December 2026 (task 59): the road is now #4a5a7a, so the body scores 2.96 against it. The body colour is unchanged.
- Baked shading: for each triangle take its normal and height. Light comes from direction (-0.35, 0.85, 0.40). Lit amount t = clamp(0.5 + 0.5 * dot(normal, light), 0, 1) ^ 1.15. Shadow colour = the base colour times 0.58 mixed 30% toward `#1b2136`; highlight colour = the base times 1.06 mixed toward warm white `#fff1dc` by 12% times the base brightness; the face colour = the shadow-to-highlight mix at t, then times a height factor from 0.72 at the ground to 1 at 0.55 m (smoothstep). Lights are flat colours (no shading). Colours are computed in linear space (Three.js vertex colours are linear). Faces are not smoothed (every triangle has its own normal).
- Dispose the geometry and material in `dispose()`. Update the header comment ("boxes and cylinders only") and Requirement 3.1.

## 8. Change groups for task 36.4 (one at a time, in this order)

1. Tokens and palette: `palette.ts`, the CSS variables in `index.html`, contrast pairs and test.
2. Layout shell: `layout.ts`, `index.html` grid, the pure sizing rule and its tests, both widths.
3. Left rail: mode control, chips, fields, lens squares, check squares, Move-mode panel.
4. Dock: Capture and About round buttons and their icons.
5. Timeline: transport, merged filmstrip with frame chips, ruler, playhead pill, hover guide, finding marks.
6. Status block, Motion check button and popover, Readout (four rows; the notes live in the About panel).
7. Right rail: tiles, Stage overview colours, Move-mode message.
8. Stage colours in the five 3D views (use `palette.ts`).
9. Spark car: `car-profile.ts` (pure, tested) and `subject-view.ts`.
After each group a short checkpoint with the User (`npm.cmd test`, `npm.cmd run build`, then the User looks at it).

## 9. Requirement changes needed before the tasks are written (Kiro edits `requirements.md`; show each before and after)

- A1. Requirements 1.6 and 1.7: say that "existing file" means a file that existed before the Shot Rail spec began, and that files created by this spec may be changed.
- A2. Requirement 17.6: "a dark look with one orange accent for selection, the main action and the playhead, and a pink-red reserved for warnings, always with a text label".
- A3. Requirement 17.4: the readout column shows the Angle_Label, Framing_Label, field of view and Straight_Line_Distance; the Motion_Check list opens from a button in the status block.
- A4. Requirement 17.3: add the round Capture and About buttons to the controls column; keep the list of controls otherwise.
- A5. Requirement 7.4: the Angle_Label and Framing_Label of each Camera view are shown in the tile's accessible name, tooltip and the Hint line on hover or focus, and in the Readout for the Main_Camera (the tile caption shows the ID only).
- A6. Requirement 9.6: the warning colour is the pink-red, together with a text label.
- A7. Requirement 12: the six pictures sit inside the Timeline as its filmstrip, each with a frame-number chip, and share the scrub control (12.3 stays true).
- A8. Requirement 3.1: the car is drawn from simple shapes made in code (boxes, cylinders and outlines pushed into solids) with no real brand, logo or plate text; add: the car fits the constraint box and its shading is painted into its colours. Requirement 21.1 stays true and may add the words "the car's shading is painted in".
- A9. New criteria under Requirement 17: the layout fits 1366 x 640 and 1280 x 640 without scrolling; the colour tokens and contrast pairs of section 2; touch and click targets at least 24 px; every active control uses the same filled orange style and is also marked by weight or a mark (not by colour alone).
- A10. Requirement 19.2: the pure contrast test also checks the non-text pairs listed in section 2.
- Also search the whole file for "amber" and update it.
- Added after the first review (1 December): A11 Requirement 12.7 must name the Shot_Rail_App as the subject ("THE Shot_Rail_App SHALL place the six pictures inside the Timeline..."). A12 Requirement 17.15 applies the filled-orange rule to the mode control, the lens presets, the Shot_Type buttons, the check squares and the Main badge, and says that the selected camera chip and the selected tile use the selected tint with an accent border and heavier weight; every active state is also marked by weight or a mark. A13 Requirements 5.6 and 6.5: the thresholds are shown in the Readout's More section and in the label's tooltip. A14 Requirements 18.1 and 18.2: an icon-only control has an accessible name and a tooltip that includes its key where it has one (the camera chip's x has none: "Remove cam-2"); the name and key are repeated in the Hint line. A15 Requirement 8.16: the Motion_Check button is shown in both modes. A16 Requirement 17.3: also list the sample menu and the Thirds and Safe area checks. A17 Requirement 11.7 and the glossary: the Timeline has a ruler, a playhead pill reading "Frame N . S.SS s" and a hover guide; add glossary entries Status_Block, Motion_Check_Button and Filmstrip; Open question 16 and the Introduction mention the non-text pairs and this brief.
