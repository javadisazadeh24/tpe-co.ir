# RAVAND FabLab

فب‌لب صنایع خلاق روند — the creative-industries FabLab of
**شرکت دانش‌بنیان توسعه پردازان الکترونیک فیدار پارس راویس** (Registration 8566).

A static, trilingual, hand-built web experience: an artistic landing page, a full
store and one generated page for every product. No framework, no backend, no
database and no payment gateway.

- Company founded: **۱۳۹۹ / 2020**
- RAVAND brand launch: **شهریور ۱۴۰۵ / August 2026**
- Official broker designation: received **۱۴۰۵ / 2026**, an event independent of
  the company's founding and of RAVAND's launch
- Brand line: **«هر ساختنی یک روند دارد»**
- Arabic brand name is always **روند**

## Routes

| Route | File | Purpose |
| --- | --- | --- |
| `/fablab/` | `index.html` | Landing page, hero, philosophy, capabilities, workshop, product rail, broker badge, contact |
| `/fablab/store/` | `store/index.html` | Search, category filter, sorting, 51 products |
| `/fablab/store/products/{slug}/` | generated | One static page per product |

The site works from a domain root, a GitHub Pages project path or a local static
server. `assets/js/config.js` resolves the `/fablab/` base from its own script URL.

## Languages

| Language | Code | Direction | UI font |
| --- | --- | --- | --- |
| Persian (default) | `fa` | RTL | Vazirmatn, Nastaliq for display headlines |
| English | `en` | LTR | Inter |
| Arabic | `ar` | RTL | Noto Naskh Arabic |

- The choice is stored in `localStorage` (`ravand_lang_v1`) and can be forced with
  `?lang=fa`, `?lang=en` or `?lang=ar`.
- All interface copy lives in `assets/js/i18n.js`.
- Product names, categories, summaries and optional long copy live in
  `assets/data/products.json`.
- Fonts are self-hosted under `assets/fonts/` (SIL OFL).

## Folder map

```
fablab/
├─ index.html                     landing page (also the shell source)
├─ store/
│  ├─ index.html                  generated store page
│  └─ products/{slug}/index.html  generated product pages
├─ assets/
│  ├─ css/                        ravand.css (design system), store.css, fonts.css
│  ├─ js/
│  │  ├─ config.js                facts, contacts, paths, files
│  │  ├─ i18n.js                  fa / en / ar interface strings
│  │  ├─ app.js                   language, cart, WhatsApp, menus, image fallback
│  │  ├─ catalog.js               card, price and fallback-art renderer
│  │  ├─ home.js                  hero media + random product rail
│  │  ├─ store.js                 search, filters, sort, URL state
│  │  └─ product.js               gallery, quantity, request, related products
│  ├─ data/
│  │  ├─ products.json            51 products (source of truth)
│  │  ├─ categories.json          18 categories
│  │  ├─ product-images.json      generated list of real PNG files
│  │  └─ site-media.json          hero and social-preview media
│  ├─ images/products/{slug}/     real product PNGs (1.png–3.png)
│  ├─ videos/                     hero-video slot (awaiting approved clip)
│  ├─ brand/                      logo, favicons, broker designation mark
│  └─ fonts/                      self-hosted WOFF2 files
├─ tools/                         Node build scripts
├─ PRODUCT-IMAGE-MAP.md           generated image status
├─ PRODUCT-EDITING-GUIDE.md       how to edit products safely
└─ README.md
```

## Run locally

From the repository root:

```bash
python -m http.server 8123 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8123/fablab/`.

## Build commands

Run from the repository root, in this order after changing source data:

```bash
node fablab/tools/build-image-manifest.js
node fablab/tools/build-data.js "C:/path/to/fablab store.html"
node fablab/tools/build-store.js
node fablab/tools/build-products.js
node fablab/tools/build-image-map.js
node fablab/tools/build-seo-assets.js
```

- `build-image-manifest.js` scans `assets/images/products/` and records the PNGs
  that actually exist, with dimensions and byte sizes.
- `build-data.js` rebuilds `products.json` from the supplied price list and
  **preserves** local `description`, `technical`, `seo`, `featured`, category
  assignments, review notes and wood-base options by slug. It is only needed
  when the external price list changes.
- `build-store.js` re-reads the landing shell and writes `store/index.html`.
- `build-products.js` writes all 51 product pages.
- `build-image-map.js` rewrites `PRODUCT-IMAGE-MAP.md`.

After editing only `products.json` by hand, `build-store.js` and
`build-products.js` are enough (plus `build-image-map.js` if images changed).

## Product list

- 51 products, 18 categories.
- 47 priced; 4 price-pending (quote): `chabahar-martian-mountains`,
  `hajizadeh-figure`, `persian-pomegranate-lady`, `multifunction-clipboard`.
- Categories use latin slugs for clean filter URLs, e.g.
  `?cat=sculptures-and-trophies`.
- Product slugs equal product ids.

## Request cart and WhatsApp

There is no checkout and no payment. A request is collected in the cart drawer
(`ravand_cart_v1`) and sent to **+98 922 670 4205** on WhatsApp as a formatted
message containing the customer name, numbered items, quantities, line totals,
product URLs, notes and either the approximate total or «استعلام قیمت».

- If any item is price-pending, the request total becomes «استعلام قیمت».
- The confirmation says the request **is ready to send** and asks the customer to
  send it in WhatsApp. It never claims the message was already sent.
- The drawer always offers SMS and call links as a fallback if WhatsApp cannot open.
- The store, landing page, product pages and drawer share one implementation in
  `assets/js/app.js`.

## Images

Product photography is PNG only: `1.png`, `2.png`, `3.png` inside
`assets/images/products/{slug}/`. `assets/data/product-images.json` is the source
of truth for which files exist. Pages never point at a missing file; products
without photography use the designed typographic fallback artwork.

Ten products currently have photography; see `PRODUCT-IMAGE-MAP.md` for the list
and for the 41 products that still need images.

The landing-page rail picks five products at random from that valid set only.
Its images use `data-src` and are released by an IntersectionObserver when the
rail approaches the viewport. This replaces native lazy loading, which did not
load the off-screen duplicate group inside the continuously translated track
and left empty frames during the loop. A broken image gets an intentional
typographic fallback instead of a broken frame.

## Hero image, video and social image

Neither the final hero photograph nor the dedicated AI introduction clip has
been delivered. `assets/data/site-media.json` controls all of them. Leave the
active fields empty to keep the designed placeholder; the agreed target paths
are recorded under `videoPlan` and in `assets/videos/README.md`.

```json
{
  "heroImage": "",
  "heroAlt": { "fa": "", "en": "", "ar": "" },
  "heroObjectPosition": "50% 45%",
  "heroCaption": { "fa": "", "en": "", "ar": "" },
  "heroVideo": "",
  "heroVideoWebm": "",
  "heroVideoPoster": "",
  "ogImage": ""
}
```

When files are approved, set relative paths in the active fields, fill the
three-language alt/caption values and set `ogImage`. The video uses the
existing circular frame with `object-fit: cover`, muted autoplay, `playsinline`
and loop; it is requested only near the viewport, and reduced-motion users see
the poster or placeholder. Do not point an active field at a missing file, and
do not substitute the older TPE corporate clip at `/videos/hero-video.mp4`.

## SEO

- Unique title, description, canonical, `hreflang` for fa/en/ar and `x-default`.
- Open Graph and Twitter cards; product images are used when available.
- JSON-LD: `Organization`/`WebSite` on the landing page, `CollectionPage` +
  `ItemList` on the store, `Product` + `BreadcrumbList` on product pages.
- Price-pending products and products with unpriced wood variants omit the
  `offers` block instead of publishing a misleading price.
- Root `robots.txt` and `sitemap.xml` are generated by
  `node fablab/tools/build-seo-assets.js`; the sitemap contains all 51 product
  routes plus the landing page, store and company root.
- Static Persian markup is served first and localized in the browser.

## Accessibility and motion

- Skip link, landmark structure, visible focus, labelled controls.
- Closed cart drawer is `inert` and `aria-hidden`.
- The product rail pauses on hover and focus, supports pointer/touch drag,
  previous/next buttons and RTL/LTR direction. Its duplicate group is
  `aria-hidden` and `inert`, so screen readers and tab order see each product
  once.
- The circular hero frame keeps subtle, slow CSS/SVG motion; small screens get
  fewer animations.
- `prefers-reduced-motion` stops automatic motion, hero video autoplay and
  reveal animations.
- Lighthouse scores should be rerun after interface changes; historic scores do
  not verify the current product options and content.

## Deployment

Upload the `fablab/` folder to the same path on the static host (GitHub Pages).
No build step runs on the server, no environment variables are required and no
API is called. Keep the folder name `fablab` if the public URL remains
`https://tpe-co.ir/fablab/`.

## Content rules

- Never invent dimensions, weights, projects, testimonials, certifications or
  equipment specifications. PLA Plus and FDM apply to printed parts per the
  product owner; do not extend that material claim to other components.
- Dimensions come from the supplied pricing-research workbook (46 of 51
  products; verbatim Persian, translated into English and Arabic). The five
  products without a source value and every weight field stay empty; the UI
  hides empty rows instead of printing placeholders.
- Product stories are editorial drafts and carry `contentReview.status` and a
  reason until the product owner approves them. English and Arabic stories may
  fall back to the localized product summary until translations are approved.
- Twelve products with an explicit base dimension currently expose Russian pine
  and walnut choices. Their wood type is marked for review because the source
  data did not identify the base species. Walnut requests are sent without a
  guessed price; no Product Offer schema is emitted for these variants.
- Other unknown technical fields stay empty; the UI hides empty rows.
- Industrial and engineering services are not sold in this store. A discreet
  reference with a link to `https://tpe-co.ir/` introduces design, engineering,
  product development and specialist project services without changing the
  creative-product order flow.
- The official broker badge is limited to the field of industrial design. It
  must not be generalised to all FabLab or company services.
