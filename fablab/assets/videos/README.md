# Hero video slot

The circular hero frame is wired for the approved RAVAND introduction clip.
No video is committed here yet — the CEO has not delivered the final file, and
an unrelated clip must not be substituted.

## Required files

| File | Purpose | Status |
| --- | --- | --- |
| `ravand-intro.mp4` | primary source (H.264, muted, loop) | awaiting CEO file |
| `ravand-intro.webm` | optional alternative source | awaiting CEO file |
| `../images/ravand-intro-poster.webp` | poster / reduced-motion still | awaiting CEO file |

## How to activate

1. Put the approved files at the paths above (keep the names exactly).
2. In `assets/data/site-media.json`, copy those relative paths into the active
   fields `heroVideo`, `heroVideoWebm` and `heroVideoPoster`.
3. Fill `heroVideoAlt` in Persian, English and Arabic if the clip needs a
   description.

The frame keeps `object-fit: cover`, the circular mask, muted autoplay,
`playsinline` and loop. The video is only requested when the hero is close to
the viewport. With `prefers-reduced-motion: reduce` it does not play
automatically and the poster (or the designed placeholder) is shown.

Do not point an active media field at a file that does not exist.
