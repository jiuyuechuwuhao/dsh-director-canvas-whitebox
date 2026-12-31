# microdrama · Director Desk (Web)

**Live suite:**
- Portal: https://microdrama.jiuyuechuwuhao.cloud/portal/
- Workshop: https://microdrama.jiuyuechuwuhao.cloud/workshop/
- Director: https://microdrama.jiuyuechuwuhao.cloud/director/
- Assets (placeholder): https://microdrama.jiuyuechuwuhao.cloud/assets/
- Editor (placeholder): https://microdrama.jiuyuechuwuhao.cloud/editor/

Legacy domain `canvas3d-whitebox.jiuyuechuwuhao.cloud` is retained only for redirection to `/director/`.

A browser-based 3D director desk for film and short-drama previsualization.
Instead of generating video directly from a prompt, it turns a shot into an
**editable 3D white-model project** first: actor blocking, camera position,
focal length and movement live in a scene you can inspect, adjust and reuse,
and the rendered white-model animation then constrains downstream AI video
generation.

```
Video  ->  3D project  ->  3D white-model animation  ->  AI video generation
```

## Why

Video generation tools do not keep an editable 3D staging asset, and
conventional 3D director desks cannot reverse-engineer staging from a
reference clip. Recreating classic shots as white-model video by hand proves
the demand but does not scale. This project builds the missing middle layer:
batch, pipeline-driven generation of editable 3D staging projects, including
a reusable library of master-shot camera templates.

## Four entry points

- **Text to 3D** — describe a shot, get a staged white-model scene.
- **Image to 3D** — derive staging from a reference frame.
- **Hand-built 3D** — place actors, props and cameras directly.
- **Video to 3D** — reverse a reference clip into an editable project
  (batch pipeline, Stage 0–7).

## What is in the demo

- Real-time Three.js stage with actor stand-ins (capsule "pill" proxies that
  encode only position, size and facing), props and set pieces.
- Camera work: focal length / aspect controls, saved camera positions,
  A/B take comparison, composition guides.
- A camera-movement template library (47 templates) with movement-discipline
  checks, plus review mode and one-click rough cut.
- Five-dimension QC indicators and an honest verification readout.
- Export of white-model preview video (draft and full-length).

## Status — honest scope

This is a research prototype under active development, not a finished
commercial product. The staging, camera and template layers work end to end
in the browser today. Fully automatic high-precision video-to-3D reverse
engineering is **not** complete yet; that gap is exactly what the pipeline
work is closing. Mobile layout exists but has not had full real-device
verification.

## Tech

Static web app (HTML/CSS/JavaScript, Three.js), no build step. Open
`index.html` through any static server, or use the live demo above.

## License

MIT. Third-party components keep their own licenses; see the `*-LICENSE.txt`
and `*-NOTICE.txt` files in this repository.

---

Maintainer: Ying Ma (Anhui University; doctoral student, Communication
University of China) — research on AIGC and audiovisual communication.
