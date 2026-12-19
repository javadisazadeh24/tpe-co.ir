/* ==========================================================================
   RAVAND FabLab — build static product pages
   Usage: node fablab/tools/build-products.js
   Reads assets/data/products.json and writes one page per product to
   fablab/store/products/{slug}/index.html.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const { shell, escapeHtml, jsonLd } = require('./layout');
const DIMENSIONS = require('../assets/js/dimensions');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'products.json'), 'utf8'));
const products = data.products || [];
const page = shell({ prefix: '../../../', storeHref: '../../' });

let imageManifest = { products: {} };
try {
  imageManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'product-images.json'), 'utf8'));
} catch (e) {
  imageManifest = { products: {} };
}

function filesOf(product) {
  const entry = imageManifest.products && imageManifest.products[product.slug];
  return entry && entry.files ? entry.files.slice() : [];
}

function sizeOf(product, file) {
  const entry = imageManifest.products && imageManifest.products[product.slug];
  return entry && entry.sizes ? entry.sizes[file] || null : null;
}

function imageSrc(product, file) {
  const entry = imageManifest.products && imageManifest.products[product.slug];
  const version = entry && entry.hashes ? entry.hashes[file] || '' : '';
  return '../../../assets/images/products/' + escapeHtml(product.slug) + '/' + escapeHtml(file) +
    (version ? '?v=' + encodeURIComponent(version) : '');
}

function webpVariants(product, file) {
  const entry = imageManifest.products && imageManifest.products[product.slug];
  const map = entry && entry.webp ? entry.webp[file] : null;
  if (!map) return [];
  return Object.keys(map)
    .map((width) => map[width])
    .filter((variant) => variant && variant.file && variant.width)
    .sort((a, b) => a.width - b.width);
}

function variantSrc(product, file, variant) {
  const entry = imageManifest.products && imageManifest.products[product.slug];
  const version = entry && entry.hashes ? entry.hashes[file] || '' : '';
  return '../../../assets/images/products/' + escapeHtml(product.slug) + '/' + escapeHtml(variant.file) +
    (version ? '?v=' + encodeURIComponent(version) : '');
}

function picture(product, file, options) {
  const o = options || {};
  const size = sizeOf(product, file);
  const dimensions = size ? ' width="' + size.width + '" height="' + size.height + '"' : '';
  const img = '<img src="' + imageSrc(product, file) + '" alt="' + escapeHtml(o.alt || '') + '"' + dimensions +
    ' loading="' + (o.loading || 'lazy') + '" fetchpriority="' + (o.fetchpriority || 'auto') + '" decoding="async" data-catalog-image>';
  const srcset = webpVariants(product, file).map((variant) => variantSrc(product, file, variant) + ' ' + variant.width + 'w').join(', ');
  if (!srcset) return img;
  return '<picture><source type="image/webp" srcset="' + srcset + '" sizes="' + escapeHtml(o.sizes || '(min-width: 1180px) 620px, (min-width: 641px) 56vw, 92vw') + '">' + img + '</picture>';
}

function faText(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.fa || '';
}

function technicalRows(product) {
  const tech = product.technical || {};
  const rows = [];
  function add(label, value) {
    const text = faText(value);
    if (text) rows.push({ label, value: text });
  }
  const rawDimensions = faText(tech.dimensions);
  if (rawDimensions) {
    const formatted = DIMENSIONS.format(rawDimensions, 'fa');
    rows.push({ label: 'ابعاد محصول', value: formatted || 'نیازمند تأیید' });
  }
  add('وزن', tech.weight);
  add('متریال', tech.material);
  add('روش ساخت', tech.productionMethod);
  add('کاربرد', tech.use);
  add('سفارشی‌سازی', tech.customization);
  (tech.specifications || []).forEach((spec) => {
    const label = faText(spec.label);
    const value = faText(spec.value);
    if (label && value) rows.push({ label, value });
  });
  return rows;
}

function woodBaseMarkup(product) {
  if (!product.woodBaseOptions || !product.woodBaseOptions.length) return '';
  return `<div class="product-wood-base">
    <label for="wood-base" data-i18n="product.woodBaseLabel">جنس پایه</label>
    <select id="wood-base" data-wood-base required>
      <option value="" data-i18n="product.woodBasePrompt">نوع چوب پایه را انتخاب کنید</option>
      <option value="russian-pine" data-i18n="product.russianPine">چوب روس · اقتصادی‌تر</option>
      <option value="walnut" data-i18n="product.walnut">چوب گردو · بافت طبیعی و لوکس‌تر؛ قیمت با استعلام</option>
    </select>
    <p data-i18n="product.woodBaseNote">قیمت پایه نمایش‌داده‌شده برای چوب روس است. قیمت پایهٔ گردو پس از تأیید روند اعلام می‌شود.</p>
  </div>`;
}

const faNumber = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });

function faPrice(value) {
  return faNumber.format(value) + ' تومان';
}

function staticArt(product, className) {
  const index = String(product.order).padStart(2, '0');
  const latin = (product.category.en || '').toUpperCase();
  const letter = (product.name.en || product.slug || 'R').trim().charAt(0).toUpperCase();
  const motif = product.order % 4;
  return '' +
    '<div class="product-art' + (className ? ' ' + className : '') + '" data-motif="' + motif + '" aria-hidden="true">' +
      '<span class="product-art__grid"></span>' +
      '<span class="product-art__index">' + escapeHtml(index) + '</span>' +
      '<span class="product-art__letter">' + escapeHtml(letter) + '</span>' +
      '<svg class="product-art__lines" viewBox="0 0 400 500" preserveAspectRatio="none">' +
        '<circle cx="200" cy="250" r="142" />' +
        '<ellipse cx="200" cy="250" rx="186" ry="62" transform="rotate(-28 200 250)" />' +
        '<path d="M-30 382C84 318 152 436 264 372s122-86 184-28" />' +
        '<path d="M-20 438C96 380 168 480 286 418s108-64 158-18" />' +
      '</svg>' +
      '<span class="product-art__category" dir="ltr">' + escapeHtml(latin) + '</span>' +
    '</div>';
}

function staticPrice(product) {
  const p = product.price || {};
  if (p.status === 'quote' || p.amount == null) {
    return '<span class="price price--pending">استعلام قیمت</span>' +
      '<span class="price__note">برای استعلام قیمت و ثبت درخواست با روند تماس بگیرید.</span>';
  }
  return '<span class="price">' + faPrice(p.amount) + '</span>';
}

function offer(product, url) {
  const p = product.price || {};
  if (p.status === 'quote' || p.amount == null) return null;
  return {
    '@type': 'Offer',
    url,
    priceCurrency: 'IRR',
    price: p.amount * 10,
    availability: 'https://schema.org/PreOrder'
  };
}

function build(product) {
  const url = 'https://tpe-co.ir/fablab/store/products/' + product.slug + '/';
  const name = product.name.fa;
  const summary = product.summary.fa;
  const story = faText(product.description) || summary;
  const category = product.category.fa;
  const seo = product.seo || {};
  const savedSeoTitle = faText(seo.title);
  const seoSuffix = savedSeoTitle.includes(' | ')
    ? savedSeoTitle.slice(savedSeoTitle.indexOf(' | '))
    : ' | فروشگاه روند';
  const seoTitle = name + seoSuffix;
  const seoDescription = faText(seo.description) || summary;
  const quoteText = 'سلام، دربارهٔ قیمت و موجودی «' + name + '» سؤال دارم.';
  const inquiry = 'https://wa.me/989226704205?text=' + encodeURIComponent(quoteText);
  const telegramInquiry = 'https://t.me/RAVAND_FabLab?text=' + encodeURIComponent(quoteText);
  const files = filesOf(product);
  const imageRel = files.length
    ? '../../../assets/images/products/' + product.slug + '/' + files[0]
    : '';
  const image = imageRel
    ? 'https://tpe-co.ir/fablab/assets/images/products/' + product.slug + '/' + files[0]
    : 'https://tpe-co.ir/fablab/assets/brand/ravand-logo.png';
  const specs = technicalRows(product);
  const specMarkup = specs.map((row) =>
    '<div class="product-specs__row"><dt>' + escapeHtml(row.label) + '</dt><dd>' + escapeHtml(row.value) + '</dd></div>'
  ).join('');
  const galleryFrames = files.length
    ? files.map((file, index) => {
        return `<figure class="product-gallery__frame${index === 0 ? ' is-active' : ''}" data-frame="${index}">
                  ${staticArt(product, 'product-art--hero')}
                  ${picture(product, file, {
                    alt: name + '، ' + category + '، تصویر ' + (index + 1),
                    loading: index === 0 ? 'eager' : 'lazy',
                    fetchpriority: index === 0 ? 'high' : 'auto'
                  })}
                  <span class="product-gallery__frame-no" dir="ltr">${String(index + 1).padStart(2, '0')}</span>
                </figure>`;
      }).join('')
    : '';
  const galleryThumbs = files.length > 1
    ? files.map((file, index) => {
        return `<button class="product-gallery__thumb${index === 0 ? ' is-active' : ''}" type="button" data-thumb="${index}" aria-pressed="${index === 0 ? 'true' : 'false'}">
                  <span class="sr-only">تصاویر محصول </span>
                  ${staticArt(product, 'product-art--thumb')}
                  ${picture(product, file, { alt: '', sizes: '120px', loading: 'lazy' })}
                  <span class="product-gallery__thumb-no" dir="ltr">${String(index + 1).padStart(2, '0')}</span>
                </button>`;
      }).join('')
    : '';
  const baseOffer = offer(product, url);
  if (baseOffer && product.woodBaseOptions && product.woodBaseOptions.length) {
    baseOffer.description = 'قیمت پایه با پایهٔ چوب روس؛ قیمت پایهٔ گردو پس از استعلام اعلام می‌شود.';
  }
  const productSchema = {
    '@type': 'Product',
    '@id': url + '#product',
    name,
    sku: product.id,
    category,
    description: story,
    url,
    brand: { '@type': 'Brand', name: 'RAVAND' },
    offers: baseOffer || undefined
  };
  if (files.length) productSchema.image = files.map((file) => image.replace(/[^/]+$/, file));
  if (!productSchema.offers) delete productSchema.offers;

  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      productSchema,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'روند', item: 'https://tpe-co.ir/fablab/' },
          { '@type': 'ListItem', position: 2, name: 'فروشگاه', item: 'https://tpe-co.ir/fablab/store/' },
          { '@type': 'ListItem', position: 3, name: category, item: 'https://tpe-co.ir/fablab/store/?cat=' + encodeURIComponent(product.categoryKey) },
          { '@type': 'ListItem', position: 4, name, item: url }
        ]
      }
    ]
  };

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <script>document.documentElement.classList.add('js');</script>

  <title>${escapeHtml(seoTitle || (name + ' | فروشگاه روند'))}</title>
  <meta name="description" content="${escapeHtml(seoDescription)}">
  <meta name="author" content="RAVAND FabLab — Tosee Pardazan Electronic Fidar Pars Ravis">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta name="theme-color" content="#164D3B">

  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="fa" href="${url}">
  <link rel="alternate" hreflang="en" href="${url}?lang=en">
  <link rel="alternate" hreflang="ar" href="${url}?lang=ar">
  <link rel="alternate" hreflang="x-default" href="${url}">

  <meta property="og:type" content="product">
  <meta property="og:site_name" content="RAVAND FabLab">
  <meta property="og:title" content="${escapeHtml(seoTitle || name)}">
  <meta property="og:description" content="${escapeHtml(seoDescription)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta property="og:image:alt" content="${escapeHtml(name)}">
  <meta property="og:locale" content="fa_IR">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(seoTitle || name)}">
  <meta name="twitter:description" content="${escapeHtml(seoDescription)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">

  <link rel="icon" href="../../../assets/brand/favicon-64.png" type="image/png" sizes="64x64">
  <link rel="apple-touch-icon" href="../../../assets/brand/apple-touch-icon.png">
  <link rel="preload" href="../../../assets/fonts/vazirmatn-arabic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../../../assets/fonts/noto-nastaliq-urdu-arabic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../../../assets/css/fonts.css">
  <link rel="stylesheet" href="../../../assets/css/ravand.css">
  <link rel="stylesheet" href="../../../assets/css/store.css">

  <script type="application/ld+json">
${jsonLd(structured)}
  </script>
</head>

<body data-product-slug="${escapeHtml(product.slug)}">
  <a class="skip-link" href="#main" data-i18n="a11y.skip">رفتن به محتوای اصلی</a>

  ${page.sprite}

  ${page.header}

  ${page.menu}

  <main id="main" class="product-page">
    <div class="shell">
      <nav class="breadcrumb" aria-label="مسیر صفحه">
        <a href="../../../" data-i18n="product.home">آغاز</a>
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <a href="../../" data-i18n="product.storeCrumb">فروشگاه</a>
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <a href="../../?cat=${encodeURIComponent(product.categoryKey)}" data-product-breadcrumb-cat>${escapeHtml(category)}</a>
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <span aria-current="page" data-product-breadcrumb-name>${escapeHtml(name)}</span>
      </nav>

      <div data-product-page>
        <div class="product">
          <div class="product__media">
            <div class="product-gallery" role="group" aria-label="تصاویر محصول" data-i18n-aria-label="product.gallery">
              <div class="product-gallery__main" data-gallery-main>
                ${galleryFrames}
              </div>
              <div class="product-gallery__thumbs" data-gallery-thumbs${galleryThumbs ? '' : ' hidden'}>
                ${galleryThumbs}
              </div>
            </div>
          </div>

          <div class="product__info">
            <p class="product__cat" data-product-cat>${escapeHtml(category)}</p>
            <h1 class="product__title display" data-product-name>${escapeHtml(name)}</h1>
            <p class="product__summary" data-product-summary>${escapeHtml(summary)}</p>

            <div class="product__pricebox" data-product-price>${staticPrice(product)}</div>
            ${woodBaseMarkup(product)}

            <dl class="product__meta">
              <div>
                <dt data-i18n="product.availability">موجودی</dt>
                <dd data-product-availability>سفارشی‌سازی و ساخت</dd>
              </div>
              <div>
                <dt data-i18n="product.category">دسته‌بندی</dt>
                <dd data-product-category>${escapeHtml(category)}</dd>
              </div>
              <div>
                <dt data-i18n="product.sku">شناسه</dt>
                <dd dir="ltr" data-product-sku>${escapeHtml(product.id)}</dd>
              </div>
            </dl>

            <div class="product__buy">
              <div class="qty qty--large" role="group" aria-label="تعداد" data-i18n-aria-label="product.qty">
                <button class="qty__btn" type="button" data-product-qty-dec aria-label="کم کردن تعداد">−</button>
                <span class="qty__value" data-product-qty>۱</span>
                <button class="qty__btn" type="button" data-product-qty-inc aria-label="افزودن تعداد">+</button>
              </div>
              <button class="btn btn--primary" type="button" data-product-add="${escapeHtml(product.id)}">
                <span data-i18n="product.addToCart">افزودن به درخواست</span>
                <svg aria-hidden="true"><use href="#icon-bag"></use></svg>
              </button>
            </div>

            <div class="product__actions">
              <a class="btn btn--ghost" data-product-inquiry="whatsapp" href="${escapeHtml(inquiry)}" target="_blank" rel="noopener">
                <svg aria-hidden="true"><use href="#icon-whatsapp"></use></svg>
                <span data-i18n="product.inquiryWhatsApp">استعلام در واتساپ</span>
              </a>
              <a class="btn btn--ghost" data-product-inquiry="telegram" href="${escapeHtml(telegramInquiry)}" target="_blank" rel="noopener">
                <svg aria-hidden="true"><use href="#icon-telegram"></use></svg>
                <span data-i18n="product.inquiryTelegram">استعلام در تلگرام</span>
              </a>
              <button class="btn btn--ghost" type="button" data-share>
                <svg aria-hidden="true"><use href="#icon-copy"></use></svg>
                <span data-i18n="product.share">اشتراک‌گذاری محصول</span>
              </button>
            </div>

            <p class="product__note" data-i18n="product.madeToOrderNote">این محصول به‌صورت سفارشی ساخته می‌شود؛ جزئیات و زمان آماده‌سازی پس از تأیید درخواست اعلام می‌شود.</p>
          </div>
        </div>

        <section class="product-story">
          <div>
            <p class="product-story__label" dir="ltr">RAVAND · STORY</p>
            <h2 data-product-story-title data-i18n="product.story">داستان محصول</h2>
          </div>
          <div>
            <p data-product-story-text>${escapeHtml(story)}</p>
          </div>
        </section>

        <section class="product-specs" data-product-specs${specMarkup ? '' : ' hidden'}>
          <h2 data-i18n="product.specs">مشخصات</h2>
          <dl class="product-specs__list" data-product-specs-list>
            ${specMarkup}
          </dl>
        </section>

        <section class="product-related">
          <div class="product-related__head">
            <h2 data-i18n="product.related">محصولات مرتبط</h2>
            <a href="../../" data-i18n="product.viewStore">مشاهدهٔ همهٔ محصولات</a>
          </div>
          <div class="product-grid" data-product-related></div>
        </section>
      </div>

      <div class="product-missing" data-product-missing hidden>
        <h2 data-i18n="product.notFound">محصول پیدا نشد</h2>
        <p data-i18n="product.notFoundText">ممکن است این محصول جابه‌جا شده باشد. به فروشگاه بازگردید.</p>
        <a class="btn btn--primary" href="../../" data-i18n="product.backToStore">بازگشت به فروشگاه</a>
      </div>
    </div>
  </main>

  ${page.footer}

  ${page.drawer}

  <p id="a11y-status" class="sr-only" aria-live="polite"></p>

  <script src="../../../assets/js/config.js"></script>
  <script src="../../../assets/js/i18n.js"></script>
  <script src="../../../assets/js/app.js"></script>
  <script src="../../../assets/js/catalog.js"></script>
  <script src="../../../assets/js/dimensions.js"></script>
  <script src="../../../assets/js/product.js"></script>
</body>
</html>
`;
}

const outRoot = path.join(ROOT, 'store', 'products');
fs.mkdirSync(outRoot, { recursive: true });

products.forEach((product) => {
  const dir = path.join(outRoot, product.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), build(product), 'utf8');
});

console.log('Wrote ' + products.length + ' product pages to ' + outRoot);
