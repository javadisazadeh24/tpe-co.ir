'use strict';

const fs = require('fs');
const path = require('path');
const { shell, escapeHtml, jsonLd, versionAssets } = require('./layout');
const locales = require('./store-locales');

const ROOT = path.resolve(__dirname, '..');
const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/products.json'), 'utf8')).products || [];
const collections = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/collections.json'), 'utf8')).collections || [];
const images = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/product-images.json'), 'utf8'));

function build(collection, lang) {
  const canonicalPath = locales.collectionPath(collection.key, lang);
  const routeDirectory = canonicalPath.replace(/^\/+/, '');
  const prefix = lang === 'fa' ? '../../../' : '../../../../';
  const storeHref = '../../';
  const page = shell({ prefix, storeHref });
  const name = locales.localized(collection.name, lang);
  const slogan = locales.localized(collection.slogan, lang);
  const intro = locales.localized(collection.intro, lang);
  const short = locales.localized(collection.short, lang);
  const identity = locales.localized(collection.identity, lang);
  const members = products.filter((product) => product.collection === collection.key);
  const title = name + ' | ' + (lang === 'fa' ? 'مجموعهٔ روند' : (lang === 'en' ? 'RAVAND Collection' : 'مجموعة روند'));
  const description = short || intro;
  const productCards = members.map((product) => locales.productCard(product, lang, images, prefix + 'assets/', routeDirectory)).join('\n');
  const related = collections.filter((item) => item.key !== collection.key).map((item) => {
    const relatedName = locales.localized(item.name, lang);
    const href = locales.relativeUrl(routeDirectory, locales.collectionPath(item.key, lang));
    return '<a class="collection-related__link" href="' + escapeHtml(href) + '" style="--collection-accent:' + escapeHtml(item.accent || '#164D3B') + '"><span dir="ltr">' + escapeHtml(item.latin) + '</span><strong>' + escapeHtml(relatedName) + '</strong><span aria-hidden="true">↗</span></a>';
  }).join('');
  const structured = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': 'https://tpe-co.ir' + canonicalPath + '#page',
        url: 'https://tpe-co.ir' + canonicalPath,
        name,
        description: intro,
        inLanguage: lang,
        isPartOf: { '@id': 'https://tpe-co.ir/fablab/#website' },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: members.length,
          itemListElement: members.map((product, index) => ({
            '@type': 'ListItem', position: index + 1,
            url: 'https://tpe-co.ir' + locales.productPath(product.slug, lang),
            name: locales.localized(product.name, lang)
          }))
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: locales.translate('brand.mark', lang), item: 'https://tpe-co.ir/fablab/' },
          { '@type': 'ListItem', position: 2, name: locales.translate('product.storeCrumb', lang), item: 'https://tpe-co.ir' + locales.storePath(lang) },
          { '@type': 'ListItem', position: 3, name, item: 'https://tpe-co.ir' + canonicalPath }
        ]
      }
    ]
  };

  const content = `<!DOCTYPE html>
<html lang="${lang}" dir="${locales.DIRECTION[lang]}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta name="theme-color" content="#164D3B">
  <link rel="canonical" href="https://tpe-co.ir${canonicalPath}">
  ${locales.addLanguageAlternates(canonicalPath)}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="RAVAND FabLab">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="https://tpe-co.ir${canonicalPath}">
  <meta property="og:image" content="https://tpe-co.ir/fablab/assets/brand/ravand-logo.png">
  <meta property="og:image:alt" content="RAVAND — ${escapeHtml(name)}">
  <meta property="og:locale" content="${locales.OG_LOCALE[lang]}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="https://tpe-co.ir/fablab/assets/brand/ravand-logo.png">
  ${lang === 'fa' ? '<link rel="preload" href="' + prefix + 'assets/fonts/vazirmatn-arabic.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="' + prefix + 'assets/fonts/noto-nastaliq-urdu-arabic.woff2" as="font" type="font/woff2" crossorigin>' : (lang === 'ar' ? '<link rel="preload" href="' + prefix + 'assets/fonts/noto-naskh-arabic-arabic.woff2" as="font" type="font/woff2" crossorigin>' : '')}
  <link rel="stylesheet" href="${prefix}assets/css/fonts.css">
  <link rel="stylesheet" href="${prefix}assets/css/ravand.css">
  <link rel="stylesheet" href="${prefix}assets/css/store.css">
  <script type="application/ld+json">\n${jsonLd(structured)}\n  </script>
</head>
<body>
  <a class="skip-link" href="#main" data-i18n="a11y.skip">رفتن به محتوای اصلی</a>
  ${page.sprite}
  ${page.header}
  ${page.menu}
  <main id="main" class="collection-page" style="--collection-accent:${escapeHtml(collection.accent || '#164D3B')}">
    <div class="shell">
      <nav class="breadcrumb" aria-label="مسیر صفحه">
        <a href="${prefix}" data-i18n="product.home">آغاز</a><span class="breadcrumb__sep" aria-hidden="true">/</span>
        <a href="${storeHref}" data-i18n="product.storeCrumb">فروشگاه</a><span class="breadcrumb__sep" aria-hidden="true">/</span>
        <span aria-current="page">${escapeHtml(name)}</span>
      </nav>
      <header class="collection-hero">
        <div class="collection-hero__copy">
          <p class="collection-hero__eyebrow"><span dir="ltr">${escapeHtml(collection.latin)}</span><span>${String(collection.order).padStart(2, '0')}</span></p>
          <h1 class="collection-hero__title display">${escapeHtml(name)}</h1>
          <p class="collection-hero__slogan">${escapeHtml(slogan)}</p>
          <p class="collection-hero__short">${escapeHtml(short)}</p>
          <p class="collection-hero__identity"><span>${escapeHtml(locales.translate('store.collectionsLabel', lang))}</span><strong>${escapeHtml(identity)}</strong></p>
          <a class="btn btn--primary" href="#collection-products">${escapeHtml(locales.translate('store.viewCollection', lang))}<svg aria-hidden="true"><use href="#icon-arrow"></use></svg></a>
        </div>
        <div class="collection-hero__mark" aria-hidden="true"><span>${escapeHtml(collection.latin)}</span><i></i><b>${String(collection.order).padStart(2, '0')}</b></div>
      </header>
      <section class="collection-introduction" aria-labelledby="collection-introduction-title">
        <p class="section-label"><span class="section-label__index" dir="ltr">01</span><span>${escapeHtml(locales.translate('store.collectionsLabel', lang))}</span><span class="section-label__line" aria-hidden="true"></span></p>
        <h2 id="collection-introduction-title" class="display">${escapeHtml(slogan)}</h2>
        <p>${escapeHtml(intro)}</p>
      </section>
      <section class="collection-products" id="collection-products" aria-labelledby="collection-products-title">
        <div class="collection-products__head"><div><p class="section-label"><span class="section-label__index" dir="ltr">02</span><span>${escapeHtml(locales.translate('store.catalogueLabel', lang))}</span><span class="section-label__line" aria-hidden="true"></span></p><h2 id="collection-products-title" class="display">${escapeHtml(name)}</h2></div><p>${members.length} ${escapeHtml(locales.translate('store.statProducts', lang))}</p></div>
        <div class="product-grid">${productCards}</div>
      </section>
      <section class="collection-related" aria-labelledby="collection-related-title">
        <div class="collection-products__head"><div><p class="section-label"><span class="section-label__index" dir="ltr">03</span><span>${escapeHtml(locales.translate('store.otherCollections', lang))}</span><span class="section-label__line" aria-hidden="true"></span></p><h2 id="collection-related-title" class="display">${escapeHtml(locales.translate('store.otherCollections', lang))}</h2></div><a href="${storeHref}">${escapeHtml(locales.translate('product.viewStore', lang))}</a></div>
        <nav class="collection-related__grid" aria-label="${escapeHtml(locales.translate('store.otherCollections', lang))}">${related}</nav>
      </section>
      <section class="collection-contact" aria-labelledby="collection-contact-title">
        <p class="section-label"><span class="section-label__index" dir="ltr">04</span><span>${escapeHtml(locales.translate('contact.label', lang))}</span><span class="section-label__line" aria-hidden="true"></span></p>
        <h2 id="collection-contact-title" class="collection-contact__title display">${escapeHtml(locales.translate('contact.customTitle', lang))}</h2>
        <p class="collection-contact__text">${escapeHtml(locales.translate('contact.customText', lang))}</p>
        <div class="collection-contact__actions">
          <a class="btn btn--primary" href="tel:+989226704205" data-call><svg aria-hidden="true"><use href="#icon-phone"></use></svg><span data-i18n="common.call">تماس تلفنی</span></a>
          <a class="btn btn--ghost" href="https://wa.me/989226704205" data-whatsapp target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#icon-whatsapp"></use></svg><span data-i18n="common.whatsapp">واتساپ</span></a>
          <a class="btn btn--ghost" href="https://tpe-co.ir/work-with-us.html#collaboration-form" data-project-request target="_blank" rel="noopener"><span data-i18n="contact.projectCta">ثبت درخواست پروژه در سایت شرکت</span><svg aria-hidden="true"><use href="#icon-arrow"></use></svg></a>
        </div>
      </section>
    </div>
  </main>
  ${page.footer}
  ${page.drawer}
  <p id="a11y-status" class="sr-only" aria-live="polite"></p>
  <script src="${prefix}assets/js/config.js"></script>
  <script src="${prefix}assets/js/i18n.js"></script>
  <script src="${prefix}assets/js/app.js"></script>
</body>
</html>`;
  return locales.pageLanguage(content, lang, canonicalPath, routeDirectory);
}

for (const collection of collections) {
  for (const lang of locales.LANGS) {
    const directory = lang === 'fa'
      ? path.join(ROOT, 'store', 'collections', collection.key)
      : path.join(ROOT, 'store', lang, 'collections', collection.key);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, 'index.html'), versionAssets(build(collection, lang)), 'utf8');
  }
}
console.log('Wrote ' + (collections.length * locales.LANGS.length) + ' localized collection pages.');
