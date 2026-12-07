# Tasman Bridge — Modal render plan (build-ahead, platform later)

Adapted from general-slocum-short/modal (3 functions, no schedule).
Account najeebkhan1075, Modal Starter, $30/month free credit,
budget cap locked $30. NEVER pay anything; stay inside free credit
(modelled ~$1.3/video at cpu=8/memory=16384).

- App `tasman-bridge-short`, volume `tasman-bridge-frames`,
  repo https://github.com/najeebkhan1075/tasman-bridge-short (public),
  comp TasmanBridgeShort, TOTAL_FRAMES 1940, cpu=8 / memory=16384.
- Functions: render_range, zip_frames, stitch_and_mux (no schedule).
- Per-frame JPEG save via remotion/scripts/render-frames.mjs
  (element-<N>.jpeg), 50-frame chunks, verified skip — never
  re-render a finished frame.
- Stitch: image2 demuxer, `-framerate 30` BEFORE `-i`, %05d.jpeg,
  mux audio/mix.wav with -map 0:v:0 -map 1:a:0 WITHOUT `-shortest`,
  verify 1440x2560 / 30 fps / 1940 frames / 64.639 s, run short_qa.py.

```bash
modal deploy modal/modal_app.py
modal run modal/modal_app.py::render_range --a 0 --b 49    # test FIRST
modal run modal/modal_app.py::stitch_and_mux
modal volume get tasman-bridge-frames tasman-bridge-final.mp4 .
```
Do NOT log anything out. Do not start until parent assigns platform.
