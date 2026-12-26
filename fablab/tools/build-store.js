/* ==========================================================================
   RAVAND FabLab — build the store page
   Usage: node fablab/tools/build-store.js
   Reads fablab/index.html for the shell and products.json for the ItemList,
   then writes fablab/store/index.html.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const { shell, escapeHtml, jsonLd, versionAssets } = require('./layout');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'products.json'), 'utf8'));
const collectionData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'collections.json'), 'utf8'));
const imageManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'product-images.json'), 'utf8'));
const products = data.products || [];
const page = shell({ prefix: '../', storeHref: './' });
const locales = require('./store-locales');

const itemList = products.map((product, index) => ({
  '@type': 'ListItem',
  position: index + 1,
  url: 'https://tpe-co.ir/fablab/store/products/' + product.slug + '/',
  name: product.name.fa
}));

const structured = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      '@id': 'https://tpe-co.ir/fablab/store/#page',
      url: 'https://tpe-co.ir/fablab/store/',
      name: 'فروشگاه روند',
      description: 'محصولات هنری و کاربردی فب‌لب صنایع خلاق روند.',
      isPartOf: { '@id': 'https://tpe-co.ir/fablab/#website' },
      inLanguage: ['fa', 'en', 'ar'],
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: products.length,
        itemListElement: itemList
      }
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'روند', item: 'https://tpe-co.ir/fablab/' },
        { '@type': 'ListItem', position: 2, name: 'فروشگاه', item: 'https://tpe-co.ir/fablab/store/' }
      ]
    }
  ]
};

const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <script>document.documentElement.classList.add('js');</script>

  <title>فروشگاه روند | اشیائی که روند دارند</title>
  <meta name="description" content="فروشگاه فب‌لب صنایع خلاق روند؛ محصولات هنری و کاربردی با قیمت، موجودی و امکان ثبت درخواست.">
  <meta name="author" content="RAVAND FabLab — Tosee Pardazan Electronic Fidar Pars Ravis">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta name="theme-color" content="#164D3B">

  <link rel="canonical" href="https://tpe-co.ir/fablab/store/">
  <link rel="alternate" hreflang="fa" href="https://tpe-co.ir/fablab/store/">
  <link rel="alternate" hreflang="en" href="https://tpe-co.ir/fablab/store/?lang=en">
  <link rel="alternate" hreflang="ar" href="https://tpe-co.ir/fablab/store/?lang=ar">
  <link rel="alternate" hreflang="x-default" href="https://tpe-co.ir/fablab/store/">

  <meta property="og:type" content="website">
  <meta property="og:site_name" content="RAVAND FabLab">
  <meta property="og:title" content="فروشگاه روند | اشیائی که روند دارند">
  <meta property="og:description" content="محصولات هنری و کاربردی روند؛ قیمت، موجودی و ثبت درخواست.">
  <meta property="og:url" content="https://tpe-co.ir/fablab/store/">
  <meta property="og:image" content="https://tpe-co.ir/fablab/assets/brand/ravand-logo.png">
  <meta property="og:locale" content="fa_IR">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="فروشگاه روند">
  <meta name="twitter:description" content="محصولات هنری و کاربردی روند؛ قیمت، موجودی و ثبت درخواست.">
  <meta name="twitter:image" content="https://tpe-co.ir/fablab/assets/brand/ravand-logo.png">

  <link rel="icon" href="../assets/brand/favicon-64.png" type="image/png" sizes="64x64">
  <link rel="apple-touch-icon" href="../assets/brand/apple-touch-icon.png">
  <link rel="preload" href="../assets/fonts/vazirmatn-arabic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fonts/noto-nastaliq-urdu-arabic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../assets/css/fonts.css">
  <link rel="stylesheet" href="../assets/css/ravand.css">
  <link rel="stylesheet" href="../assets/css/store.css">

  <script type="application/ld+json">
${jsonLd(structured)}
  </script>
</head>

<body>
  <a class="skip-link" href="#main" data-i18n="a11y.skip">رفتن به محتوای اصلی</a>

  ${page.sprite}

  ${page.header}

  ${page.menu}

  <main id="main">
    <section class="store-hero" id="top">
      <div class="store-hero__grid" aria-hidden="true"></div>
      <svg class="store-hero__waves" viewBox="0 0 1200 620" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-60 430C130 330 240 500 420 430s250-190 430-110 220 190 400 120"/>
        <path d="M-40 500C160 390 280 560 470 490s250-170 420-100 220 170 380 110"/>
        <path d="M-50 560C150 460 300 610 500 550s240-140 400-90 200 150 370 90"/>
      </svg>

      <div class="shell store-hero__inner">
        <div class="store-hero__copy">
          <p class="store-hero__eyebrow">
            <span data-i18n="store.label">فروشگاه</span>
            <span class="store-hero__dot" aria-hidden="true"></span>
            <span dir="ltr">RAVAND STORE</span>
          </p>
          <h1 class="store-hero__title display" data-i18n="store.title">اشیائی که روند دارند</h1>
          <p class="store-hero__lead" data-i18n="store.pageLead">اشیائی که روند دارند؛ محصولات هنری و کاربردی روند با قیمت، موجودی و صفحهٔ مستقل.</p>
          <div class="store-hero__actions">
            <a class="btn btn--primary" href="#catalogue">
              <span data-i18n="store.heroCta">دیدن محصولات</span>
              <svg aria-hidden="true"><use href="#icon-arrow"></use></svg>
            </a>
            <a class="btn btn--ghost" href="tel:+989226704205" data-call>
              <svg aria-hidden="true"><use href="#icon-phone"></use></svg>
              <span data-i18n="common.call">تماس تلفنی</span>
            </a>
          </div>
        </div>

        <div class="store-hero__side">
          <dl class="store-hero__stats">
            <div>
              <dt data-i18n="store.statProducts">محصول</dt>
              <dd data-store-stat-products>${products.length}</dd>
            </div>
            <div>
              <dt data-i18n="store.statCategories">دسته‌بندی</dt>
              <dd data-store-stat-categories>—</dd>
            </div>
          </dl>
          <p class="store-hero__note" data-i18n="store.priceNote">قیمت‌ها به تومان است. پس از ارسال درخواست، همکاران روند برای تأیید قیمت، موجودی و زمان آماده‌سازی با شما هماهنگ می‌شوند.</p>
        </div>
      </div>
    </section>

    <section class="store-contact" id="custom-order" aria-labelledby="store-contact-title">
      <div class="shell store-contact__inner">
        <div class="store-contact__copy">
          <p class="section-label">
            <span data-i18n="contact.label">تماس</span>
            <span class="section-label__line" aria-hidden="true"></span>
          </p>
          <h2 id="store-contact-title" class="store-contact__title display" data-i18n="contact.customTitle">سفارشی‌سازی یا نمونه‌سازی می‌خواهید؟</h2>
          <p class="store-contact__text" data-i18n="contact.customText">برای سفارشی‌سازی محصول، ساخت نمونهٔ اولیه یا سفارش تعداد، تلفنی یا در واتساپ با روند تماس بگیرید. برای پروژه‌های صنعتی و مهندسی، درخواست پروژه را در سایت اصلی شرکت ثبت کنید.</p>
        </div>
        <div class="store-contact__actions">
          <a class="btn btn--primary" href="tel:+989226704205" data-call>
            <svg aria-hidden="true"><use href="#icon-phone"></use></svg>
            <span data-i18n="common.call">تماس تلفنی</span>
          </a>
          <a class="btn btn--ghost" href="https://wa.me/989226704205" data-whatsapp target="_blank" rel="noopener">
            <svg aria-hidden="true"><use href="#icon-whatsapp"></use></svg>
            <span data-i18n="common.whatsapp">واتساپ</span>
          </a>
          <a class="btn btn--ghost" href="https://tpe-co.ir/work-with-us.html#collaboration-form" data-project-request target="_blank" rel="noopener">
            <span data-i18n="contact.projectCta">ثبت درخواست پروژه در سایت شرکت</span>
            <svg aria-hidden="true"><use href="#icon-arrow"></use></svg>
          </a>
        </div>
      </div>
    </section>

    <section class="store-editorial" id="collections">
      <div class="shell">
        <div class="store-editorial__head">
          <p class="section-label">
            <span class="section-label__index" dir="ltr">00</span>
            <span data-i18n="store.collectionsLabel">مجموعه‌های تحریریه</span>
            <span class="section-label__line" aria-hidden="true"></span>
          </p>
          <h2 class="store-editorial__title display" data-i18n="store.otherCollections">شش مجموعهٔ تحریریه</h2>
          <p class="store-editorial__lead" data-i18n="store.collectionsLead">هر اثر زیرمجموعهٔ یکی از شش مجموعهٔ تحریریه است؛ توضیح هر مجموعه را بخوانید و از همان‌جا محصولاتش را ببینید.</p>
        </div>
        <div class="store-editorial__grid" data-store-collection-cards role="list"
          aria-label="فهرست مجموعه‌های تحریریه" data-i18n-aria-label="store.collectionsGridLabel"></div>
        <div class="store-editorial__marquee" data-store-collection-marquee aria-hidden="true"></div>
      </div>
    </section>

    <section class="store-catalogue" id="catalogue">
      <div class="shell">
        <div class="store-catalogue__head">
          <div>
            <p class="section-label">
              <span class="section-label__index" dir="ltr">01</span>
              <span data-i18n="store.catalogueLabel">فهرست فروشگاه</span>
              <span class="section-label__line" aria-hidden="true"></span>
            </p>
            <h2 class="store-catalogue__title display" data-i18n="store.catalogueTitle">از تندیس تا جاکلیدی</h2>
          </div>
          <p class="store-catalogue__aside" data-i18n="store.lead">گزیده‌ای از محصولات هنری و کاربردی روند؛ هر محصول، یک صفحهٔ مستقل و یک داستان.</p>
        </div>

        <div class="store-tools">
          <div class="store-search">
            <label class="sr-only" for="store-search" data-i18n="store.searchLabel">جست‌وجو</label>
            <svg class="store-search__icon" aria-hidden="true"><use href="#icon-search"></use></svg>
            <input id="store-search" type="search" data-store-search autocomplete="off"
              placeholder="جست‌وجوی محصول…" data-i18n-placeholder="store.searchPlaceholder">
            <button class="store-search__clear" type="button" data-store-search-clear hidden
              aria-label="پاک کردن جست‌وجو" data-i18n-aria-label="store.clearSearch">
              <svg aria-hidden="true"><use href="#icon-close"></use></svg>
            </button>
          </div>

          <div class="store-sort">
            <label for="store-sort" data-i18n="store.sortLabel">مرتب‌سازی</label>
            <div class="store-sort__field">
              <select id="store-sort" data-store-sort>
                <option value="featured" data-i18n="store.sortFeatured">گزیده</option>
                <option value="newest" data-i18n="store.sortNewest">تازه‌ترین</option>
                <option value="price-asc" data-i18n="store.sortPriceAsc">ارزان‌ترین</option>
                <option value="price-desc" data-i18n="store.sortPriceDesc">گران‌ترین</option>
                <option value="name" data-i18n="store.sortName">نام</option>
              </select>
              <svg aria-hidden="true"><use href="#icon-chevron"></use></svg>
            </div>
          </div>

          <div class="store-sort store-price-filter">
            <label for="store-price-filter" data-i18n="store.priceFilterLabel">وضعیت قیمت</label>
            <div class="store-sort__field">
              <select id="store-price-filter" data-store-price-filter>
                <option value="all" data-i18n="store.priceFilterAll">همهٔ محصولات</option>
                <option value="priced" data-i18n="store.priceFilterPriced">دارای قیمت اعلام‌شده</option>
                <option value="inquiry" data-i18n="store.priceFilterInquiry">نیازمند استعلام قیمت</option>
              </select>
              <svg aria-hidden="true"><use href="#icon-chevron"></use></svg>
            </div>
          </div>
        </div>

        <p class="store-filter-label" data-i18n="store.collectionsLabel">مجموعه‌های تحریریه</p>
        <div class="store-cats store-cats--collections" data-store-collections role="group" aria-label="مجموعه‌های تحریریه" data-i18n-aria-label="store.collectionsLabel"></div>

        <p class="store-filter-label" data-i18n="store.filterLabel">دسته‌بندی</p>
        <div class="store-cats" data-store-categories role="group" aria-label="دسته‌بندی" data-i18n-aria-label="store.filterLabel"></div>

        <article class="store-collection-intro" data-store-collection-intro hidden></article>

        <div class="store-results-meta">
          <p class="store-count" data-store-count aria-live="polite"></p>
          <p class="store-results-meta__note" data-i18n="store.priceNote">قیمت‌ها به تومان است. پس از ارسال درخواست، همکاران روند برای تأیید قیمت، موجودی و زمان آماده‌سازی با شما هماهنگ می‌شوند.</p>
        </div>

        <p class="store-loading" data-store-loading data-i18n="store.loading">در حال بارگذاری محصولات…</p>

        <div class="store-error" data-store-error hidden>
          <p data-i18n="store.error">بارگذاری محصولات ممکن نشد. صفحه را دوباره باز کنید.</p>
          <button class="btn btn--ghost btn--small" type="button" data-store-reset data-i18n="store.clearFilters">پاک کردن فیلترها</button>
        </div>

        <div class="store-results" data-store-results hidden>
          <div class="product-grid" data-store-grid aria-label="فهرست محصولات" data-i18n-aria-label="store.gridLabel"></div>
        </div>

        <div class="store-empty" data-store-empty hidden>
          <span class="store-empty__mark" aria-hidden="true">∅</span>
          <h3 data-i18n="store.noResults">محصولی با این مشخصات پیدا نشد.</h3>
          <p data-i18n="store.noResultsHint">عبارت جست‌وجو یا فیلترها را تغییر دهید.</p>
          <button class="btn btn--ghost btn--small" type="button" data-store-reset data-i18n="store.clearFilters">پاک کردن فیلترها</button>
        </div>

        <noscript>
          <p class="store-noscript" data-i18n="store.noscript">فهرست محصولات و پیوند به صفحهٔ هر محصول در همین صفحه در دسترس است؛ برای فیلتر و جست‌وجوی تعاملی، جاوااسکریپت را فعال کنید.</p>
        </noscript>
      </div>
    </section>

    <section class="store-request">
      <div class="shell store-request__inner">
        <div>
          <p class="section-label">
            <span class="section-label__index" dir="ltr">02</span>
            <span data-i18n="cart.title">درخواست‌های من</span>
            <span class="section-label__line" aria-hidden="true"></span>
          </p>
          <h2 class="store-request__title display" data-i18n="cart.requestTitle">درخواست سفارش از فروشگاه روند</h2>
          <p data-i18n="store.note">محصولات به‌صورت سفارشی ساخته می‌شوند. پس از ارسال درخواست، همکاران روند برای تأیید قیمت، موجودی و زمان آماده‌سازی با شما هماهنگ می‌شوند.</p>
          <p class="industrial-cta">
            <span data-i18n="industrial.text">برای پروژه‌های صنعتی، طراحی مهندسی و توسعهٔ محصول، درخواست پروژه را در سایت اصلی شرکت ثبت کنید یا تلفنی تماس بگیرید.</span>
            <a href="https://tpe-co.ir/work-with-us.html#collaboration-form" data-project-request target="_blank" rel="noopener">
              <span data-i18n="contact.projectCta">ثبت درخواست پروژه در سایت شرکت</span>
              <svg aria-hidden="true"><use href="#icon-arrow"></use></svg>
            </a>
            <a href="https://tpe-co.ir/" data-website target="_blank" rel="noopener">
              <span data-i18n="industrial.link">وب‌سایت شرکت</span>
              <svg aria-hidden="true"><use href="#icon-arrow"></use></svg>
            </a>
          </p>
        </div>
        <div class="store-request__actions">
          <button class="btn btn--khaki" type="button" data-cart-open>
            <span data-i18n="cart.title">درخواست‌های من</span>
            <svg aria-hidden="true"><use href="#icon-bag"></use></svg>
          </button>
          <a class="btn btn--light" href="https://wa.me/989226704205" data-whatsapp target="_blank" rel="noopener">
            <span data-i18n="common.whatsapp">واتساپ</span>
            <svg aria-hidden="true"><use href="#icon-whatsapp"></use></svg>
          </a>
          <a class="btn btn--light" href="tel:+989226704205" data-call>
            <span data-i18n="common.call">تماس تلفنی</span>
            <svg aria-hidden="true"><use href="#icon-phone"></use></svg>
          </a>
          <p data-i18n="store.bulkNote">برای سفارش تعداد و سفارش‌های سازمانی با شرکت تماس بگیرید: ۰۹۲۲۶۷۰۴۲۰۵</p>
        </div>
      </div>
    </section>
  </main>

  ${page.footer}

  ${page.drawer}

  <p id="a11y-status" class="sr-only" aria-live="polite"></p>

  <script src="../assets/js/config.js"></script>
  <script src="../assets/js/i18n.js"></script>
  <script src="../assets/js/app.js"></script>
  <script src="../assets/js/catalog.js"></script>
  <script src="../assets/js/store.js"></script>
</body>
</html>
`;

function renderCollectionCard(meta, lang, routeDirectory) {
  const name = locales.localized(meta.name, lang);
  const slogan = locales.localized(meta.slogan, lang);
  const intro = locales.localized(meta.intro, lang);
  const short = locales.localized(meta.short, lang);
  const href = locales.relativeUrl(routeDirectory, locales.collectionPath(meta.key, lang));
  const count = products.filter((product) => product.collection === meta.key).length;
  return '<article class="collection-card" role="listitem" style="--collection-accent:' + locales.escapeHtml(meta.accent || '#164D3B') + '">' +
    '<span class="collection-card__watermark" aria-hidden="true" dir="ltr">' + locales.escapeHtml(meta.latin || '') + '</span>' +
    '<p class="collection-card__eyebrow"><span class="collection-card__dot" aria-hidden="true"></span><span dir="ltr">' + locales.escapeHtml(meta.latin || '') + '</span><span class="collection-card__index" dir="ltr">' + String(meta.order).padStart(2, '0') + '</span></p>' +
    '<h3 class="collection-card__title"><a href="' + locales.escapeHtml(href) + '">' + locales.escapeHtml(name) + '</a></h3>' +
    '<p class="collection-card__slogan">' + locales.escapeHtml(slogan) + '</p><p class="collection-card__text">' + locales.escapeHtml(short || intro) + '</p>' +
    '<div class="collection-card__foot"><span class="collection-card__count">' + count + ' ' + locales.escapeHtml(locales.translate('store.statProducts', lang)) + '</span>' +
    '<a class="collection-card__link" href="' + locales.escapeHtml(href) + '">' + locales.escapeHtml(locales.translate('store.viewCollection', lang)) + '<svg aria-hidden="true"><use href="#icon-arrow"></use></svg></a></div></article>';
}

function buildLocalizedStore(lang) {
  const routeDirectory = lang === 'fa' ? 'fablab/store/' : 'fablab/store/' + lang + '/';
  const canonicalPath = locales.storePath(lang);
  const description = locales.translate('store.schemaDescription', lang);
  const title = locales.translate('store.pageTitle', lang) + ' | ' + locales.translate('store.title', lang);
  const assetPrefix = lang === 'fa' ? '../assets/' : '../../assets/';
  let output = html;

  output = output.replace(/<link rel="alternate" hreflang="[^"]+" href="[^"]+">\s*/g, '');
  output = output.replace('<link rel="canonical" href="https://tpe-co.ir/fablab/store/">',
    '<link rel="canonical" href="https://tpe-co.ir' + canonicalPath + '">\n  ' + locales.addLanguageAlternates(canonicalPath));
  output = output.replace(/<title>[\s\S]*?<\/title>/, '<title>' + locales.escapeHtml(title) + '</title>');
  output = output.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + locales.escapeHtml(description) + '">');
  output = output.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + locales.escapeHtml(title) + '">');
  output = output.replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + locales.escapeHtml(description) + '">');
  output = output.replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="https://tpe-co.ir' + canonicalPath + '">');
  output = output.replace(/<meta property="og:locale" content="[^"]*">/, '<meta property="og:locale" content="' + locales.OG_LOCALE[lang] + '">');
  output = output.replace(/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + locales.escapeHtml(title) + '">');
  output = output.replace(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + locales.escapeHtml(description) + '">');

  const collectionCards = collectionData.collections.map((item) => renderCollectionCard(item, lang, routeDirectory)).join('\n');
  output = output.replace(/<div class="store-editorial__grid" data-store-collection-cards[^>]*><\/div>/,
    '<div class="store-editorial__grid" data-store-collection-cards role="list" aria-label="' + locales.escapeHtml(locales.translate('store.collectionsGridLabel', lang)) + '">' + collectionCards + '</div>');

  const cards = products.map((product) => locales.productCard(product, lang, imageManifest, assetPrefix, routeDirectory)).join('\n');
  output = output.replace(/<div class="product-grid" data-store-grid[^>]*><\/div>/,
    '<div class="product-grid" data-store-grid aria-label="' + locales.escapeHtml(locales.translate('store.gridLabel', lang)) + '">' + cards + '</div>');
  output = output.replace('class="store-results" data-store-results hidden', 'class="store-results" data-store-results');
  output = output.replace('data-store-loading data-i18n="store.loading"', 'data-store-loading hidden data-i18n="store.loading"');

  if (lang !== 'fa') {
    output = output.replace(/\.\.\/assets\//g, '../../assets/');
    output = output.replace(/\.\.\/#/g, '../../#');
  }
  if (lang === 'en') {
    output = output.replace(/\s*<link rel="preload" href="[^"]*\/fonts\/[^"]+"[^>]*>/g, '');
  } else if (lang === 'ar') {
    output = output.replace(/\s*<link rel="preload" href="[^"]*noto-nastaliq-urdu-arabic\.woff2"[^>]*>/g, '');
    output = output.replace(/vazirmatn-arabic\.woff2/g, 'noto-naskh-arabic-arabic.woff2');
  }

  const jsonLdMatch = output.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  if (jsonLdMatch) {
    const graph = JSON.parse(jsonLdMatch[1]);
    graph['@graph'].forEach((node) => {
      if (node['@type'] === 'CollectionPage') {
        node['@id'] = 'https://tpe-co.ir' + canonicalPath + '#page';
        node.url = 'https://tpe-co.ir' + canonicalPath;
        node.name = locales.translate('store.pageTitle', lang);
        node.description = description;
        node.inLanguage = lang;
        node.mainEntity.itemListElement = products.map((product, index) => ({
          '@type': 'ListItem', position: index + 1,
          url: 'https://tpe-co.ir' + locales.productPath(product.slug, lang),
          name: locales.localized(product.name, lang)
        }));
      } else if (node['@type'] === 'BreadcrumbList') {
        node.itemListElement[0].name = locales.translate('brand.mark', lang);
        node.itemListElement[1].name = locales.translate('product.storeCrumb', lang);
        node.itemListElement[1].item = 'https://tpe-co.ir' + canonicalPath;
      }
    });
    output = output.replace(jsonLdMatch[0], '<script type="application/ld+json">\n' + JSON.stringify(graph, null, 2).replace(/</g, '\\u003c') + '\n  </script>');
  }

  output = locales.pageLanguage(output, lang, canonicalPath, routeDirectory);
  return output;
}

['fa', 'en', 'ar'].forEach((lang) => {
  const route = lang === 'fa' ? path.join(ROOT, 'store', 'index.html') : path.join(ROOT, 'store', lang, 'index.html');
  fs.mkdirSync(path.dirname(route), { recursive: true });
  fs.writeFileSync(route, versionAssets(buildLocalizedStore(lang)), 'utf8');
  console.log('Wrote ' + route + ' (' + products.length + ' static product links, ' + lang + ')');
});
