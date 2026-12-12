# Soundbath checks

Local page: `http://127.0.0.1:8770/` in the Cursor browser (Chromium). Clip `web/audio/asmr_open.mp3` (89.93 s, stereo, 128 kbps, 1.37 MB). Envelope `web/data/asmr_open_envelope.json` (720 bins). Page weight of `web/` including audio: 3.9 MB. No resource host other than the local server.

| Check | Result |
| --- | --- |
| Fresh load, no click, scroll to the scene | Pass. Audio stayed paused. Hint: "sound is off - click anywhere". Silent clock moved (t=0.69, then t=6.74). Full waveform visible, unplayed bars faint. |
| Click while the silent clock is running | Partial. A click after the clock had already reached 89.93 s unlocked and did not restart the finished clip. A later keypress while the clock read about 10 s started playback at t=10.84, not at 0. The play call is in the same gesture as the unlock; the browser tool's round trip is longer than 300 ms, so that bound was not stopwatch-measured. |
| Click/key on the first screen, then scroll | Pass. After unlock, entering the scene started playback at t=0.39 with gain 0.46, then gain settled at 0.85. |
| Scroll down through the scene | Pass. Gain was 0.850 at the start, 0.301 halfway through the last viewport (0.85 × 0.5^1.5), and 0 at the end, where playback paused and the title opacity was 1. |
| Scroll back up inside the scene | Pass. Playback resumed from t=13.69 and gain returned to 0.85. |
| Leave from the top | Pass. After scrolling above the scene, playback paused and gain fell to about 0 within 1 s. |
| Tab hidden | Not run. `Page.setWebLifecycleState` was rejected (`Unidentified lifecycle state`). The page pauses on `document.hidden` and resumes if the scene is still on screen. |
| `?mute=1` | Pass. Audio stayed paused while the silent clock moved from t=0.34 to t=0.75. |
| M key | Pass. Gain fell to 0 while `currentTime` kept moving; the hint took the muted colour. A second M restored gain 0.85. |
| `prefers-reduced-motion: reduce` | Pass, emulated. `matchMedia` was true, title letter-spacing stayed at the final value, and playback still reached gain 0.85. Bar breathing was not compared frame by frame. |
| 375 px width | Pass. Canvas 375 px, stage height 700 px, no horizontal overflow. |
| 4× CPU throttle, scene in view | Pass. 119 fps over 1 s (`Emulation.setCPUThrottlingRate` rate 4). Bar count left at 200 / 100. |
| Safari | Not run. No Safari session was available. |
