# Product editing guide

Everything the store shows about a product comes from
`assets/data/products.json`. The 51 product pages are generated; never edit a
generated `store/products/{slug}/index.html` by hand.

## 1. Find the product

Search the file for its slug:

```bash
node -e "const d=require('./fablab/assets/data/products.json');console.log(d.products.map(p=>p.slug).join('\n'))"
```

Or search the Persian name in `products.json`.

## 2. Product shape

```json
{
  "id": "peace-freedom",
  "slug": "peace-freedom",
  "order": 29,
  "name": {
    "fa": "المان صلح و آزادی",
    "en": "Peace & Freedom Sculpture",
    "ar": "المان السلام والحرية"
  },
  "category": {
    "fa": "تندیس و المان",
    "en": "Sculptures & Trophies",
    "ar": "منحوتات وتذكارات"
  },
  "categoryKey": "sculptures-and-trophies",
  "categoryKeys": ["sculptures-and-trophies", "wall-decor"],
  "summary": {
    "fa": "…",
    "en": "…",
    "ar": "…"
  },
  "description": { "fa": "", "en": "", "ar": "" },
  "technical": {
    "dimensions":      { "fa": "", "en": "", "ar": "" },
    "weight":          { "fa": "", "en": "", "ar": "" },
    "material":        { "fa": "", "en": "", "ar": "" },
    "productionMethod":{ "fa": "", "en": "", "ar": "" },
    "use":             { "fa": "", "en": "", "ar": "" },
    "customization":   { "fa": "", "en": "", "ar": "" },
    "specifications": [
      { "label": { "fa": "", "en": "", "ar": "" },
        "value": { "fa": "", "en": "", "ar": "" } }
    ]
  },
  "seo": {
    "title":       { "fa": "", "en": "", "ar": "" },
    "description": { "fa": "", "en": "", "ar": "" }
  },
  "price": {
    "status": "priced",
    "min": 3500000,
    "compareAt": 3700000,
    "amount": 3500000,
    "discount": 5.4
  },
  "availability": "made-to-order",
  "images": [],
  "featured": true
}
```

### Field rules

| Field | Rule |
| --- | --- |
| `id`, `slug` | Stable latin identifier. Used in the URL and image folder. Do not change after publishing. |
| `order` | Display order; also drives the fallback artwork number. |
| `name` | Required in fa, en and ar. |
| `category` / `categoryKey` | Primary category. Must match `categories.json`; `categoryKey` remains the breadcrumb and filter URL value. |
| `categoryKeys` | Primary and secondary filter categories, all keys from `categories.json`. |
| `summary` | Short card/store text. Required in all three languages. |
| `description` | Product story. Drafts that need owner verification are marked in `contentReview`; empty translations fall back to the localized summary. |
| `technical` | Leave any unknown value as an empty string. Empty rows are hidden. |
| `technical.material` | PLA Plus applies to 3D-printed parts per the product owner; do not describe the whole product as plastic. |
| `woodBaseOptions` | Use only for products with a wooden base. Available values: `russian-pine` and `walnut`. Keep walnut price pending until verified. |
| `technical.specifications` | Optional extra rows; a row is shown only when both label and value exist. |
| `seo` | Optional overrides. Empty means the product name/summary fallback is used. |
| `price.status` | `"priced"` or `"quote"`. |
| `price.amount` | Final price in **Toman** as an integer. `null` for quote products. |
| `price.compareAt` | Optional original price, greater than `amount`. |
| `price.discount` | Optional percentage, e.g. `5.4`. |
| `images` | Legacy slot list; leave empty. `product-images.json` is the source of truth. |
| `featured` | `true` products appear first in the default sort. |

### Quote products

Set `"status": "quote"` and `"amount": null`. The UI shows
«در حال تعیین قیمت» / “Price pending”, omits the JSON-LD offer, and puts
«استعلام قیمت» in the request total. Never write a guessed price.

### Dimensions

`technical.dimensions` is filled from the supplied workbook
`RAVAND_Product_Market_Pricing_Research_v2 (1).xlsx`, sheet «تحلیل قیمت بازار»,
column M «توضیحات ابعاد محصول». 46 products have a value; 5 products
(`chabahar-martian-mountains`, `decorative-persian-sword`,
`fishing-cat-figure`, `rotating-phone-stand`, `touch-switch-partner`) have no
supplied dimensions and stay empty. The Persian string is kept verbatim (only
whitespace is collapsed) and English/Arabic are direct translations. Where the
source does not state a unit, the display adds centimetres per the product
owner's instruction while preserving every recorded number and order. The
display localizes labels and digits in fa/en/ar. Weights stay empty: the
workbook's «گرم محصول» column has no values. Do not guess a value for any of
these fields.

After editing dimensions, regenerate the static pages:

```bash
node fablab/tools/build-products.js
```

## 3. Add or change photography

1. Create `assets/images/products/{slug}/`.
2. Add `1.png` (required), then optionally `2.png` and `3.png`.
3. PNG only. Use exactly `1.png`, `2.png` and `3.png`; other names are ignored.
4. Run:

```bash
node fablab/tools/build-image-manifest.js
node fablab/tools/build-products.js
node fablab/tools/build-image-map.js
```

The manifest stores image fingerprints so browsers/CDNs fetch replaced photos
instead of showing a cached older copy. The manifest and
`PRODUCT-IMAGE-MAP.md` update automatically. If no image exists, leave the
folder absent; the page shows fallback artwork. Uploading files alone is not
enough: regenerate the manifest and product pages, then deploy both the images
and generated files together.

## 4. Add a new product

1. Add the product object to `products.json` with a unique slug and all three
   names and summaries.
2. If it belongs to a new category, add the category to `categories.json` with a
   latin `key`, all three names and an `order`.
3. Add images under `assets/images/products/{new-slug}/`.
4. Rebuild:

```bash
node fablab/tools/build-image-manifest.js
node fablab/tools/build-store.js
node fablab/tools/build-products.js
node fablab/tools/build-image-map.js
```

5. Open `/fablab/store/` and the new product URL; test fa, en and ar.

**Warning:** `build-data.js` rebuilds from the external price list and preserves
`description`, `technical`, `seo`, `featured`, secondary categories, review
notes and wood-base options. A product that exists only
in `products.json` but not in the external list would be dropped by that command.
Add new products to the external source list first, or avoid running
`build-data.js` after hand-adding products.

## 5. Categories

`categories.json` controls filter chips:

```json
{
  "key": "sculptures-and-trophies",
  "name": { "fa": "تندیس و المان", "en": "Sculptures & Trophies", "ar": "منحوتات وتذكارات" },
  "order": 1
}
```

`key` must be latin, lowercase and URL-safe. It must match a product's
`categoryKey` or one of its `categoryKeys`.

## 6. Localized copy rules

- Persian is the primary language; write natural Persian first.
- Do not translate the brand as «راوند» in Arabic — always «روند».
- Keep official facts exact: company founded ۱۳۹۹ / 2020; RAVAND launched
  شهریور ۱۴۰۵ / August 2026; broker designation received ۱۴۰۵ / 2026.
- Avoid the old “request is not a confirmed order” disclaimer. Customer copy
  should simply explain that the team confirms price, availability and
  preparation time after the request is sent.

## 7. QA checklist

- [ ] `node --check` passes for edited JS files.
- [ ] `/fablab/store/` shows the expected number of products.
- [ ] Search finds the product in Persian and English.
- [ ] Category filter URL contains the right `cat` key.
- [ ] Product page has correct name, price/quote state and gallery.
- [ ] Missing photos show fallback art, never a broken image.
- [ ] Add to request → drawer → WhatsApp message includes the product URL.
- [ ] Wood selection is required where offered; walnut remains price-pending and
      its selected value appears in the cart and outgoing request.
- [ ] English is LTR; Persian and Arabic are RTL.
- [ ] No invented dimensions, weights, materials or certifications.
- [ ] Lighthouse accessibility, best practices and SEO remain 100.
