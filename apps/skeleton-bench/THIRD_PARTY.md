# Third-party software

| Package | Version | Licence |
| --- | --- | --- |
| three | 0.187.0 | MIT |
| @types/three | 0.187.0 | MIT |
| Vite | 7.3.8 | MIT |
| Vitest | 3.2.7 | MIT |
| TypeScript | 5.9.3 | Apache-2.0 |
| @mediapipe/tasks-vision | 1.2.3 | Apache-2.0 |
| Hand Landmarker model (hand_landmarker.task) | per model card | Apache-2.0 |

## MediaPipe (Tier B, hand gestures)

- `@mediapipe/tasks-vision` 1.2.3 is Apache-2.0. The package contains no LICENSE or NOTICE file, so the full licence text is kept in this app at `LICENSE-APACHE-2.0.txt`. The wasm files are self-hosted from the app's own folder.
- Hand Landmarker model: Apache-2.0 according to Google's model card. Research reference: Zhang et al., "MediaPipe Hands: On-device Real-time Hand Tracking", 2020, arXiv:2006.10214 (https://arxiv.org/abs/2006.10214).
- The model card marks the model experimental. Out-of-scope uses: surveillance and identity recognition. This app uses it only to read hand poses for the Stage controls and does not store or send camera images.
- MediaPipe Tasks may send usage metrics to Google, and no way to switch this off was found (docs/build-notes.md, Task 24.1).

## Facts and sources

The facts shown for the Parts are paraphrased from these web pages (no text or images copied). Each Part's claims and the page behind each claim are in docs/sources.md.

- Heat Exchange Institute, Tech Sheet 133 "Basics of Shell and Tube Heat Exchangers": https://assets.noviams.com/novi-file-uploads/hei/TDS/Shell_and_Tube/FINALTechSheet133BasicsofShellTubeHeatExchangers-f217490d.pdf
- Rajiv Mukherjee, "Effectively Design Shell-and-Tube Heat Exchangers", Chemical Engineering Progress, February 1998: https://my.che.utah.edu/~ring/Design%20I/Articles/Sizing%20Shell%20and%20Tube%20Heat%20Exchanger.pdf
- NPTEL course 103103027, module 1, lecture 1: https://archive.nptel.ac.in/content/storage2/courses/103103027/module1/lec1/1.html
- EnggCyclopedia, Heat Exchanger Parts: https://enggcyclopedia.com/2023/01/heat-exchanger-parts
- Wermac, Heat Transfer by Shell and Tube Heat Exchangers, part five: https://www.wermac.org/equipment/heatexchanger_part5.html
- M. J. French and M. B. Widden, "The spring-and-lever balancing mechanism, George Carwardine and the Anglepoise lamp", Proc. IMechE Part C, vol. 214, 2000: https://eprints.lancs.ac.uk/id/eprint/20295/1/20295.pdf

The 3D shapes are drawn in code by the User's project. No model file is used.
