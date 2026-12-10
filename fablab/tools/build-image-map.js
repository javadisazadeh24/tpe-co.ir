/* ==========================================================================
   RAVAND FabLab — build PRODUCT-IMAGE-MAP.md from products.json
   Usage: node fablab/tools/build-image-map.js
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'products.json'), 'utf8'));

const rows = data.products.map((product) => {
  const status = product.price && product.price.amount != null ? 'priced' : 'quote';
  return '| ' + product.order +
    ' | ' + product.name.fa +
    ' | `' + product.slug + '`' +
    ' | ' + product.category.fa +
    ' | `assets/images/products/' + product.slug + '/`' +
    ' | ' + status + ' |';
});

const markdown = `# RAVAND Store — product image map

Every product has its own folder under \`fablab/assets/images/products/\`.
Put **PNG only** files there, named exactly \`1.png\`, \`2.png\` and \`3.png\`.
Each product supports up to three images. Missing files keep the designed
typographic fallback, so the store never shows a broken image.

- Base folder: \`fablab/assets/images/products/\`
- Product page URL: \`/fablab/store/products/{slug}/\`
- Slot 1 is the cover used on store cards and social previews.
- Keep the same aspect ratio in all three slots (recommended 4:5, e.g. 1200×1500).
- Optimise PNGs before committing (target under 400 KB each).
- Do not rename folders: the slug is the product URL and the cart key.

| # | محصول | slug | دسته‌بندی | پوشهٔ تصاویر | قیمت |
|---:|---|---|---|---|---|
${rows.join('\n')}

## Status key

- **priced** — a confirmed price exists in \`products.json\`.
- **quote** — price is pending («در حال تعیین قیمت»); the page and cart ask for a WhatsApp inquiry instead of inventing a number.

## Adding images

1. Create or open \`fablab/assets/images/products/<slug>/\`.
2. Add \`1.png\` (cover), then optionally \`2.png\` and \`3.png\`.
3. Reload the store or product page. No rebuild is required for images.
4. If a file is missing or has another extension (for example \`.jpg\`), the page keeps the fallback artwork.

See \`PRODUCT-EDITING-GUIDE.md\` for the data fields and regeneration commands.
`;

fs.writeFileSync(path.join(ROOT, 'PRODUCT-IMAGE-MAP.md'), markdown, 'utf8');
console.log('Wrote PRODUCT-IMAGE-MAP.md with ' + rows.length + ' products');
