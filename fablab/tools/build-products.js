/* ==========================================================================
   RAVAND FabLab — build static product pages
   Usage: node fablab/tools/build-products.js
   Reads assets/data/products.json and writes one page per product to
   fablab/store/products/{slug}/index.html.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const { shell, escapeHtml, jsonLd, versionAssets } = require('./layout');
const DIMENSIONS = require('../assets/js/dimensions');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'products.json'), 'utf8'));
const collectionData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'collections.json'), 'utf8'));
const products = data.products || [];
const locales = require('./store-locales');

let imageManifest = { products: {} };
let currentAssetPrefix = '../../../';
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
  return currentAssetPrefix + 'assets/images/products/' + escapeHtml(product.slug) + '/' + escapeHtml(file) +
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
  return currentAssetPrefix + 'assets/images/products/' + escapeHtml(product.slug) + '/' + escapeHtml(variant.file) +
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

function technicalRows(product, lang) {
  const tech = product.technical || {};
  const rows = [];
  function add(label, value) {
    const text = locales.localized(value, lang);
    if (text) rows.push({ label: locales.translate('product.' + label, lang), value: text });
  }
  const rawDimensions = locales.localized(tech.dimensions, lang);
  if (rawDimensions) {
    const formatted = DIMENSIONS.format(rawDimensions, lang);
    rows.push({ label: locales.translate('product.dimensions', lang), value: formatted || locales.translate('product.dimensionsPending', lang) });
  }
  add('weight', tech.weight);
  add('material', tech.material);
  add('method', tech.productionMethod);
  add('use', tech.use);
  add('customization', tech.customization);
  (tech.specifications || []).forEach((spec) => {
    const label = locales.localized(spec.label, lang);
    const value = locales.localized(spec.value, lang);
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

function staticPrice(product, lang) {
  const p = product.price || {};
  if (product.price_status === 'inquiry' || p.status === 'quote' || p.amount == null) {
    return '<span class="price price--pending">' + escapeHtml(locales.priceLabel(product, lang)) + '</span>' +
      '<span class="price__note">' + escapeHtml(locales.translate('store.pricePendingNote', lang)) + '</span>';
  }
  return '<span class="price">' + escapeHtml(locales.priceLabel(product, lang)) + '</span>';
}

function offer(product, url) {
  const p = product.price || {};
  if (product.price_status === 'inquiry' || p.status === 'quote' || p.amount == null) return null;
  return {
    '@type': 'Offer',
    url,
    priceCurrency: 'IRR',
    price: p.amount * 10,
  };
}

function build(product, lang) {
  const prefix = lang === 'fa' ? '../../../' : '../../../../';
  currentAssetPrefix = prefix;
  const storeHref = '../../';
  const page = shell({ prefix, storeHref });
  const canonicalPath = locales.productPath(product.slug, lang);
  const routeDirectory = canonicalPath.replace(/^\/+/, '');
  const url = 'https://tpe-co.ir' + locales.productPath(product.slug, lang);
  const name = locales.localized(product.name, lang);
  const summary = locales.localized(product.summary, lang);
  const story = locales.localized(product.description, lang) || summary;
  const category = locales.localized(product.category, lang);
  const seo = product.seo || {};
  const collection = collectionData.collections.find((item) => item.key === product.collection);
  const collectionName = collection ? locales.localized(collection.name, lang) : locales.translate('collection.partner.name', lang);
  const collectionTarget = collection
    ? locales.collectionPath(collection.key, lang)
    : locales.storePath(lang);
  const collectionHref = locales.relativeUrl(routeDirectory, collectionTarget) + (collection ? '' : '?collection=partner');
  const seoTitle = name + ' | ' + collectionName + ' | ' + (lang === 'fa' ? 'فروشگاه روند' : (lang === 'en' ? 'RAVAND Store' : 'متجر روند'));
  const seoDescription = locales.localized(seo.description, lang) || summary;
  const quoteText = lang === 'fa'
    ? 'سلام، دربارهٔ قیمت و موجودی «' + name + '» سؤال دارم.'
    : (lang === 'ar' ? 'مرحبًا، أود الاستفسار عن سعر وتوفر «' + name + '».' : 'Hello, I would like to ask about the price and availability of “' + name + '”.');
  const inquiry = 'https://wa.me/989226704205?text=' + encodeURIComponent(quoteText);
  const telegramInquiry = 'https://t.me/RAVAND_FabLab?text=' + encodeURIComponent(quoteText);
  const files = filesOf(product);
  const imageRel = files.length
    ? prefix + 'assets/images/products/' + product.slug + '/' + files[0]
    : '';
  const image = imageRel
    ? 'https://tpe-co.ir/fablab/assets/images/products/' + product.slug + '/' + files[0]
    : 'https://tpe-co.ir/fablab/assets/brand/ravand-logo.png';
  const socialImageAlt = files.length
    ? (locales.localized(product.imageAlt, lang) || name)
    : locales.translate('brand.name', lang);
  const specs = technicalRows(product, lang);
  const relatedProducts = products.filter((item) => {
    if (item.id === product.id) return false;
    const ownKeys = product.categoryKeys || [product.categoryKey];
    return (item.categoryKeys || [item.categoryKey]).some((key) => ownKeys.includes(key));
  });
  if (relatedProducts.length < 4) {
    products.forEach((item) => {
      if (relatedProducts.length < 4 && item.id !== product.id && !relatedProducts.includes(item)) relatedProducts.push(item);
    });
  }
  relatedProducts.splice(4);
  const pagePayload = {
    product,
    relatedProducts,
    images: Object.fromEntries([product, ...relatedProducts].map((item) => [item.slug, imageManifest.products && imageManifest.products[item.slug] || null]).filter(([, entry]) => entry))
  };
  const relatedCards = relatedProducts.map((item) => locales.productCard(item, lang, imageManifest, prefix + 'assets/', routeDirectory)).join('\n');
  const specMarkup = specs.map((row) =>
    '<div class="product-specs__row"><dt>' + escapeHtml(row.label) + '</dt><dd>' + escapeHtml(row.value) + '</dd></div>'
  ).join('');
  const galleryFrames = files.length
    ? files.map((file, index) => {
        return `<figure class="product-gallery__frame${index === 0 ? ' is-active' : ''}" data-frame="${index}">
                  ${staticArt(product, 'product-art--hero')}
                  ${picture(product, file, {
                    alt: (locales.localized(product.imageAlt, lang) || name) + (index ? ' — ' + (index + 1) : ''),
                    loading: index === 0 ? 'eager' : 'lazy',
                    fetchpriority: index === 0 ? 'high' : 'auto'
                  })}
                  <span class="product-gallery__frame-no" dir="ltr">${String(index + 1).padStart(2, '0')}</span>
                </figure>`;
      }).join('')
    : `<figure class="product-gallery__frame is-active" data-frame="0" data-empty>
        ${staticArt(product, 'product-art--hero')}
        <p class="product-gallery__empty-note">${escapeHtml(locales.translate('product.imagePlaceholder', lang))}</p>
      </figure>`;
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
    baseOffer.description = lang === 'fa'
      ? 'قیمت پایه با پایهٔ چوب روس؛ قیمت پایهٔ گردو پس از استعلام اعلام می‌شود.'
      : (lang === 'ar' ? 'السعر الأساسي مع قاعدة من خشب الصنوبر الروسي؛ ويُحدَّد سعر قاعدة الجوز بعد الاستفسار.' : 'Base price includes Russian pine; walnut base pricing is confirmed by inquiry.');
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
  if (!productSchema.offers) delete productSchema.offers;
  if (files.length) productSchema.image = files.map((file) => 'https://tpe-co.ir/fablab/assets/images/products/' + product.slug + '/' + file);

  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': url + '#page',
        url,
        name: seoTitle,
        description: seoDescription,
        inLanguage: lang,
        isPartOf: { '@id': 'https://tpe-co.ir/fablab/#website' },
        mainEntity: { '@id': url + '#product' }
      },
      productSchema,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: locales.translate('brand.mark', lang), item: 'https://tpe-co.ir/fablab/' },
          { '@type': 'ListItem', position: 2, name: locales.translate('product.storeCrumb', lang), item: 'https://tpe-co.ir' + locales.storePath(lang) },
          { '@type': 'ListItem', position: 3, name: category, item: 'https://tpe-co.ir' + locales.storePath(lang) + '?cat=' + encodeURIComponent(product.categoryKey) },
          { '@type': 'ListItem', position: 4, name, item: url }
        ]
      }
    ]
  };

  const output = `<!DOCTYPE html>
<html lang="${lang}" dir="${locales.DIRECTION[lang]}">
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
  ${locales.addLanguageAlternates(canonicalPath)}

  <meta property="og:type" content="product">
  <meta property="og:site_name" content="RAVAND FabLab">
  <meta property="og:title" content="${escapeHtml(seoTitle || name)}">
  <meta property="og:description" content="${escapeHtml(seoDescription)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta property="og:image:alt" content="${escapeHtml(socialImageAlt)}">
  <meta property="og:locale" content="${locales.OG_LOCALE[lang]}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(seoTitle || name)}">
  <meta name="twitter:description" content="${escapeHtml(seoDescription)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">

  <link rel="icon" href="${prefix}assets/brand/favicon-64.png" type="image/png" sizes="64x64">
  <link rel="apple-touch-icon" href="${prefix}assets/brand/apple-touch-icon.png">
  ${lang === 'fa' ? '<link rel="preload" href="' + prefix + 'assets/fonts/vazirmatn-arabic.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="' + prefix + 'assets/fonts/noto-nastaliq-urdu-arabic.woff2" as="font" type="font/woff2" crossorigin>' : (lang === 'ar' ? '<link rel="preload" href="' + prefix + 'assets/fonts/noto-naskh-arabic-arabic.woff2" as="font" type="font/woff2" crossorigin>' : '')}
  <link rel="stylesheet" href="${prefix}assets/css/fonts.css">
  <link rel="stylesheet" href="${prefix}assets/css/ravand.css">
  <link rel="stylesheet" href="${prefix}assets/css/store.css">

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
        <a href="${prefix}" data-i18n="product.home">آغاز</a>
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <a href="../../" data-i18n="product.storeCrumb">فروشگاه</a>
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <a href="${storeHref}?cat=${encodeURIComponent(product.categoryKey)}" data-product-breadcrumb-cat>${escapeHtml(category)}</a>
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
            <p class="product__collection"><span data-i18n="product.collection">مجموعه</span><a data-product-collection href="${escapeHtml(collectionHref)}">${escapeHtml(collectionName)}</a></p>
            <p class="product__summary" data-product-summary>${escapeHtml(summary)}</p>

            <div class="product__pricebox" data-product-price>${staticPrice(product)}</div>
            ${woodBaseMarkup(product)}

            <dl class="product__meta">
              <div>
                <dt data-i18n="product.availability">موجودی</dt>
                <dd data-product-availability>${escapeHtml(locales.translate('store.madeToOrder', lang))}</dd>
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

            <div class="custom-contact">
              <p class="custom-contact__title" data-i18n="contact.customTitle">سفارشی‌سازی یا نمونه‌سازی می‌خواهید؟</p>
              <p class="custom-contact__text" data-i18n="contact.customText">برای سفارشی‌سازی محصول، ساخت نمونهٔ اولیه یا سفارش تعداد، تلفنی یا در واتساپ با روند تماس بگیرید. برای پروژه‌های صنعتی و مهندسی، درخواست پروژه را در سایت اصلی شرکت ثبت کنید.</p>
              <div class="custom-contact__actions">
                <a class="btn btn--ghost btn--small" href="tel:+989226704205" data-call>
                  <svg aria-hidden="true"><use href="#icon-phone"></use></svg>
                  <span data-i18n="common.call">تماس تلفنی</span>
                </a>
                <a class="btn btn--ghost btn--small" href="https://wa.me/989226704205" data-whatsapp target="_blank" rel="noopener">
                  <svg aria-hidden="true"><use href="#icon-whatsapp"></use></svg>
                  <span data-i18n="common.whatsapp">واتساپ</span>
                </a>
                <a class="btn btn--ghost btn--small" href="https://tpe-co.ir/work-with-us.html#collaboration-form" data-project-request target="_blank" rel="noopener">
                  <span data-i18n="contact.projectCta">ثبت درخواست پروژه در سایت شرکت</span>
                  <svg aria-hidden="true"><use href="#icon-arrow"></use></svg>
                </a>
              </div>
            </div>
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
            <a href="${storeHref}" data-i18n="product.viewStore">مشاهدهٔ همهٔ محصولات</a>
          </div>
          <div class="product-grid" data-product-related>${relatedCards}</div>
        </section>
      </div>

      <div class="product-missing" data-product-missing hidden>
        <h2 data-i18n="product.notFound">محصول پیدا نشد</h2>
        <p data-i18n="product.notFoundText">ممکن است این محصول جابه‌جا شده باشد. به فروشگاه بازگردید.</p>
        <a class="btn btn--primary" href="${storeHref}" data-i18n="product.backToStore">بازگشت به فروشگاه</a>
      </div>
    </div>
  </main>

  ${page.footer}

  ${page.drawer}

  <p id="a11y-status" class="sr-only" aria-live="polite"></p>

  <script type="application/json" id="product-page-data">${jsonLd(pagePayload)}</script>
  <script src="${prefix}assets/js/config.js"></script>
  <script src="${prefix}assets/js/i18n.js"></script>
  <script src="${prefix}assets/js/app.js"></script>
  <script src="${prefix}assets/js/catalog.js"></script>
  <script src="${prefix}assets/js/dimensions.js"></script>
  <script src="${prefix}assets/js/product.js"></script>
</body>
</html>
`;

  return locales.pageLanguage(output, lang, canonicalPath, routeDirectory);
}

['fa', 'en', 'ar'].forEach((lang) => {
  const outRoot = lang === 'fa' ? path.join(ROOT, 'store', 'products') : path.join(ROOT, 'store', lang, 'products');
  fs.mkdirSync(outRoot, { recursive: true });
  products.forEach((product) => {
    const dir = path.join(outRoot, product.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), versionAssets(build(product, lang)), 'utf8');
  });
  console.log('Wrote ' + products.length + ' product pages (' + lang + ') to ' + outRoot);
});
