# Hero video slot

The circular hero frame plays the approved RAVAND introduction clip.

## Current files

| File | Purpose | Status |
| --- | --- | --- |
| `ravand-intro.mp4` | primary source (H.264, 720x1280, ~10s, silent) | active — `heroVideo` points to it |
| `ravand-intro.webm` | optional alternative source | not supplied; inactive |
| `../images/ravand-intro-poster.webp` | poster / reduced-motion still | not supplied; inactive |

## History / root cause

The approved clip was committed as `ravand-intro.mp4.MP4` — a double extension
with an uppercase `.MP4`. Because the agreed path was `ravand-intro.mp4`, the
loader never found it and `site-media.json` still had empty active fields. The
file was verified (MP4 `ftypmp42`, playable, 720x1280, 10.02s) and restored to
the correct path. Its content is the RAVAND workshop/process clip with the
brand overlay; it is not the legacy root-level `/videos/hero-video.mp4`.

## How it behaves

- Inside the existing circular frame, `object-fit: cover`, muted, autoplay,
  `playsinline`, loop, no native controls.
- Loading starts only when the hero is near the viewport (`IntersectionObserver`).
- `prefers-reduced-motion: reduce` keeps the clip unloaded and shows the
  branded placeholder instead.
- Any `error` (network or decode) falls back to the branded placeholder; it
  never shows a misleading play button or an unrelated stock image.

If a real WebM or poster is supplied later, put it at the path above and copy
the relative path into `heroVideoWebm` / `heroVideoPoster` in
`assets/data/site-media.json`. Never point an active field at a missing file.
