# RAVAND product photography

This folder is the single home for real product photographs.

## Rules

- One folder per product, named exactly like the product slug, for example
  `chabahar-watchtower/`.
- Files must be **PNG** and named `1.png`, `2.png`, `3.png`. One file is enough;
  three is the maximum. Do not use WebP, JPEG or invented names.
- Do not create a folder or file for a product that has no photograph yet.
  The pages automatically show designed fallback artwork.
- Do not add an `index.html` or any other file inside a product image folder.
- Photographs are displayed at a 4:5 ratio with `object-fit: cover`; use a
  portrait or square image with breathing room around the object.
- Keep file sizes reasonable (roughly under 1.5 MB each) and do not upscale.

## After adding files

```bash
node fablab/tools/build-image-manifest.js
node fablab/tools/build-products.js
node fablab/tools/build-image-map.js
```

`assets/data/product-images.json` records the files that actually exist and
their pixel dimensions. `PRODUCT-IMAGE-MAP.md` lists every product and its
current image status.

## Missing photography

Photos exist for 10 of 51 products. The other 41 products use the typographic
fallback artwork until real PNG files are supplied. See
`../../PRODUCT-IMAGE-MAP.md` for the current list.
