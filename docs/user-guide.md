# User guide

This guide is for a first-time visitor with about three minutes. It covers the two demo apps in this repository: Shot Rail and Skeleton Bench. Control names are the words on the screen.

## 1. Before you start

- Use a desktop browser. Phones and tablets are not a target.
- Shot Rail works best in a window of 1280 x 640 pixels or larger. In a window under 1280 wide or under 600 high it shows a notice at the top with the real window size and a Dismiss button. Skeleton Bench shows no such notice. Below 800 pixels wide its layout changes and the Inspector moves under the Stage.
- Both apps need WebGL, the browser's way of drawing 3D.
- There is no sign-in and no account.
- Shot Rail makes no network call and sends no analytics (its README says so). Both apps keep a few settings in your browser's local storage, on your computer. Section 5 lists them.
- Live addresses: Shot Rail https://jayse007.github.io/PathKit/shot-rail/ and Skeleton Bench https://jayse007.github.io/PathKit/skeleton-bench/. A landing page with both is at https://jayse007.github.io/PathKit/.

## 2. Shot Rail in about two minutes

Shot Rail plans camera shots. A car drives along a road and you place cameras around it. A frame is one picture of the shot. The shot runs at 30 frames per second.

1. Open the page. The big view shows the car, with the caption "Main camera view · cam-1". The timeline under it is paused at frame 0. The Status line says that the sample shot "Orbit around the car" is loaded. A one-line hint sits over the bottom of the view. Press "Got it" to hide it.
2. Press the round Play button, or Space. The car drives and the camera circles it. A shot is 240 frames (8 seconds) long. Play stops at the last frame. Press Right arrow or Left arrow to step one frame. Home and End go to the first and last frame. You can also drag across the strip of six pictures, or click one of them.
3. Hover over any control, or press Tab to it. The line marked Hint under the timeline explains it in one sentence.
4. Angle mode is on at the start (the Angle button, or key A). In the left column, under Cameras, press Add. A new camera, cam-2, copies the main camera and orbits the car. The Camera views panel on the right shows one tile per camera. You can have up to six cameras. The Remove button (x) on a camera takes it away. The main camera has none.
5. Click the cam-2 tile in Camera views. It becomes the main camera. The big view now shows what cam-2 sees, its tile gets a "Main" badge, and the caption changes to "Main camera view · cam-2". Keys 1 to 6 do the same for the camera in that slot. The Readout panel shows the Angle, Framing, Field of view and Distance of the main camera at the frame on screen.
6. Under "Placement of cam-2", change Bearing (°), Height (m) or Distance (m). Bearing is where the camera stands in a circle around the car, and 0 is the +Z side. Height is above the car's centre, from -0.5 to 40. Distance is measured sideways only, from 3 to 60. Move the slider with the mouse, or press Tab to reach it and use the arrow keys to change it one small step at a time (1 degree, 0.1 m or 0.5 m); Home and End jump to the ends. Bearing runs from 0 to 360. The shot is worked out again and playback pauses. The Lens buttons (24, 35, 50, 85) and the slider change how much the camera sees. The mouse wheel over the big view does the same.
7. At the top of the left column, "Load sample (replaces all)" lists three ready-made shots. With one camera, the sample loads at once and the timeline goes to frame 0. With two or more cameras, the app asks, for example, `Replace your 2 cameras with the sample "Crane up"?` Choose "Keep mine" (Escape does the same) or "Replace".
8. Press Move (or key M). The Camera views panel shows a message instead of tiles. The left column shows the main camera, four shot types (Push-in, Orbit, Tracking, Crane) and the Shot length in frames, from 60 to 600. Hover over a shot type to read what it means. Only the main camera can be a push-in or a crane. If you pick another main camera, the old one changes to an orbit shot, and the Status line says so.
9. Back in the left column, tick Thirds (key T) or Safe area (key G). Thirds draws two lines each way that split the frame into nine equal parts. Safe area draws the outline of the frame 3.5% in from each edge. The guides are drawn over the big view only.
10. Press Capture (key C). The browser downloads a PNG (an image file) of the big view at the frame on screen, named like `shot-orbit-around-the-car-frame-0120.png`. After you change a shot, the name starts `shot-custom-shot-` and a date and time. The guides are not in the picture.
11. At the right end of the Status line, the Motion check button reads "Motion check · no findings" or "Motion check · 2 findings". It lists rough spots in the main camera's move. A finding that has a frame is a button that takes the timeline to that frame. Escape closes the list.
12. Press About (key ?). The panel lists what the app does not do, the label cut-offs and notes, the sources, and the software used. Close it with Close or Escape.

## 3. Skeleton Bench in about two minutes

Skeleton Bench shows three simplified machines. You turn them, pull them apart and read about each part. The facts about each part are paraphrased from web pages. The specifications are invented sample data.

1. Open the page. The Pump is on the Stage in the "Skeleton" look, or in the look you chose last time. The Inspector on the right says "Pick a part to read about it". Under the controls, a hint explains Rotate mode. It shows once per browser.
2. In the Inventory on the left, click Pump, Heat exchanger or Desk lamp. The new machine starts assembled, in the centre, with no part picked. Your turn angle and zoom stay.
3. Turn the view. Drag across the Stage, move the Orbit slider, or press Left arrow or Right arrow.
4. Zoom with the mouse wheel, the Zoom slider, or the + and - keys.
5. Move the Explode slider, or press "Explode or assemble" (key E). The parts move apart. Press the button again and they move back together.
6. Click a part on the Stage, or its name under Parts in the Inspector. Its panel opens with Job, Material, Typical position and a model size marked "(sample data)". Click the same name to close it. Scroll the Inspector and the part's name stays pinned at the top. Escape, or a click on empty Stage, clears the pick.
7. The Tour has three round icon buttons: Start tour (play), Pause tour and Stop tour. Start moves the camera along a path and picks each part in turn, so the Inspector follows. Explode and position reset to 0 first. While the Tour plays or is paused, the Orbit, Zoom and Explode sliders, "Explode or assemble", "Reset position" and "Spin impeller" are disabled, keys that change the view do nothing, and drag, wheel and clicks on the Stage and on the part names do nothing. The Mode button, the Look switch, About and the Inventory still work. Choosing another machine ends the Tour. When the Tour is paused, the play button reads "Resume tour". Stop, or the end of the Tour, brings back your earlier angle and zoom and clears the picked part.
8. The Look switch has two sides, Clean and Skeleton. Click it to flip. Clean draws solid grey parts on a light background. Skeleton draws see-through parts with edges on a dark background. The app remembers your choice.
9. With the Pump showing, "Spin impeller" (key S) turns the impeller's spin off and on. It starts on. Other machines do not show this button.
10. Press the Mode button (key M). It reads "Rotate (press M for Move)" and changes to "Move (press M for Rotate)". In Move mode, drag the Stage or press the arrow keys to slide the machine. How far it slides is limited. "Reset position" (key R) puts it back in the centre. A one-line hint appears the first time you enter each mode.
11. Press About. A panel opens over the Stage with three plain statements. Close it with Close or Escape.

## 4. Keyboard keys

Keys do nothing while you type in a number field. This holds in Shot Rail, where the Shot length field is a number field, and in its Load sample menu. Skeleton Bench has no number field, and it ignores keys while a slider has focus. Ctrl, Alt and Meta combinations are always left to the browser.

Shot Rail:

| Key | What it does |
| --- | --- |
| Space | Play or pause |
| Left arrow, Right arrow | Step back or forward one frame, and pause |
| Home, End | Go to the first or last frame |
| A, M | Angle mode, Move mode |
| 1 to 6 | Make the camera in that slot the main camera |
| L | Next lens preset |
| + (or =), - | Zoom in, zoom out |
| S | Next shot type for the main camera |
| T, G | Thirds guide, Safe area guide |
| C | Capture a PNG |
| ? | Open About |

When a button has focus, Space presses that button. On a slider, Left arrow, Right arrow, Home and End move the slider. While About is open, the app's keys are off and Escape closes it.

Skeleton Bench:

| Key | What it does |
| --- | --- |
| M | Switch between Rotate and Move |
| E | Explode or assemble |
| R | Reset position |
| S | Spin impeller (Pump only) |
| + (or =), - | Zoom in, zoom out |
| Left arrow, Right arrow | Turn the view in Rotate mode, slide the machine in Move mode |
| Up arrow, Down arrow | Slide the machine in Move mode. Not used in Rotate mode |
| Escape | Close About if it is open, otherwise clear the picked part |

During a Tour only M and Escape work, and Escape only closes About.

## 5. If something looks wrong

- **The 3D view is blank or shows a message.** The browser could not start WebGL. Shot Rail suggests another browser, hardware acceleration in the browser settings, or a graphics driver update, then a reload. Skeleton Bench gives the first two. If the browser later loses WebGL, Shot Rail asks you to reload.
- **A notice about the window size (Shot Rail).** Make the window larger, or zoom the page out with Ctrl and minus. Dismiss hides it until the next reload.
- **Reduced motion.** Both apps follow your system's reduced-motion setting. Shot Rail turns off page transitions, and playback is unchanged. In Skeleton Bench, the impeller spin is off and the button is disabled with the note "Off: your system asks for less motion". "Explode or assemble" jumps and the Tour jumps from part to part, holding each one.
- **Settings do not stick.** If the browser blocks storage, both apps use their defaults and keep working. Hints appear again, and Skeleton Bench opens in the Skeleton look.
- **A reload resets the shot and the cameras.** Shot Rail stores only whether you dismissed each hint and whether each guide is on. Skeleton Bench stores only the Look and whether you saw each mode hint. Everything else starts again.

## 6. What the two apps are for

Shot Rail is a rough planning tool for camera shots. It labels the angle and framing of each view. It does not predict real footage. The car is a stand-in drawn from shapes.

Skeleton Bench is a workbench for reading about the parts of a machine. The machines are simplified models. The specifications are sample data.

PathKit, the motion library in this repository, drives the motion in both apps. For how an app uses it, read [building-an-app-on-pathkit.md](building-an-app-on-pathkit.md).
