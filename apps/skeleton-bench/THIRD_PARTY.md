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
- Hand Landmarker model: Apache-2.0 according to Google's model card "Model Card Hand Tracking (Lite_Full) with Fairness Oct 2021", https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf (read by the Reviewer on 29 November 2026). The model file comes from the link on Google's Hand Landmarker page: https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full. File SHA-256: fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1, size 7,819,105 bytes. This matches the SHA-256 that Hugging Face lists for the file (checked by the Reviewer on 29 November 2026). The file is git-ignored and copied into public/mediapipe/ by hand. Research reference: Zhang et al., "MediaPipe Hands: On-device Real-time Hand Tracking", 2020, arXiv:2006.10214 (https://arxiv.org/abs/2006.10214).
- The model card says the model is meant for experimental usage. Out of scope uses: counting hands in a crowd; gloves or occlusions; hands holding objects or with decoration (jewellery, tattoo, henna); any form of surveillance or identity recognition. This app uses the model only to read hand poses for the Stage controls and does not store or send camera images.
- The MediaPipe APIs Terms of Service (https://developers.google.com/edge/mediapipe/legal/tos) apply alongside Apache-2.0. They make the app developer responsible for informed consent from users about Google's processing of MediaPipe metrics. The Requirement 32.3 notice is how the app does this.
- MediaPipe Tasks sends usage metrics to Google. Google's privacy notice (https://developers.google.com/edge/mediapipe/solutions/privacy) describes no way to switch this off, and none was found (docs/build-notes.md, Task 24.1). The Reviewer found the address https://odml.pa.googleapis.com/v1/log in the package file vision_bundle.mjs.

## Facts and sources

The facts shown for the Parts are paraphrased from these web pages (no text or images copied). Each Part's claims and the page behind each claim are in docs/sources.md.

- Heat Exchange Institute, Tech Sheet 133 "Basics of Shell and Tube Heat Exchangers": https://assets.noviams.com/novi-file-uploads/hei/TDS/Shell_and_Tube/FINALTechSheet133BasicsofShellTubeHeatExchangers-f217490d.pdf
- Rajiv Mukherjee, "Effectively Design Shell-and-Tube Heat Exchangers", Chemical Engineering Progress, February 1998: https://my.che.utah.edu/~ring/Design%20I/Articles/Sizing%20Shell%20and%20Tube%20Heat%20Exchanger.pdf
- NPTEL course 103103027, module 1, lecture 1: https://archive.nptel.ac.in/content/storage2/courses/103103027/module1/lec1/1.html
- EnggCyclopedia, Heat Exchanger Parts: https://enggcyclopedia.com/2023/01/heat-exchanger-parts
- Wermac, Heat Transfer by Shell and Tube Heat Exchangers, part five: https://www.wermac.org/equipment/heatexchanger_part5.html
- M. J. French and M. B. Widden, "The spring-and-lever balancing mechanism, George Carwardine and the Anglepoise lamp", Proc. IMechE Part C, vol. 214, 2000: https://eprints.lancs.ac.uk/id/eprint/20295/1/20295.pdf

The 3D shapes are drawn in code by the User's project. No model file is used.
