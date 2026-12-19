'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { escapeHtml } = require('./layout');

const ROOT = path.resolve(__dirname, '..');
const BASE = '/fablab/store/';
const LANGS = ['fa', 'en', 'ar'];
const i18nContext = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/i18n.js'), 'utf8'), i18nContext);
const DICTIONARY = i18nContext.window.RAVAND_I18N;
const LOCALE = { fa: 'fa-IR', en: 'en-US', ar: 'ar-EG' };
const OG_LOCALE = { fa: 'fa_IR', en: 'en_US', ar: 'ar_SA' };
const DIRECTION = { fa: 'rtl', en: 'ltr', ar: 'rtl' };
const SWITCH_LABEL = { fa: 'فارسی', en: 'English', ar: 'العربية' };

function localized(value, lang, fallbackLang) {
  if (value == null) return '';
  if (typeof value !== 'object') return String(value);
  return value[lang] || value[fallbackLang || 'fa'] || value.en || value.ar || '';
}

function translate(key, lang) {
  const table = DICTIONARY[lang] || DICTIONARY.fa;
  return table[key] || DICTIONARY.fa[key] || key;
}

function storePath(lang) {
  return BASE + (lang === 'fa' ? '' : lang + '/');
}

function productPath(slug, lang) {
  return storePath(lang) + 'products/' + slug + '/';
}

function collectionPath(key, lang) {
  return storePath(lang) + 'collections/' + key + '/';
}

function relativeUrl(fromDirectory, target) {
  let rel = path.posix.relative(fromDirectory.replace(/^\/+/, ''), target.replace(/^\/+/, ''));
  if (!rel || !rel.startsWith('.')) rel = './' + rel;
  if (target.endsWith('/') && !rel.endsWith('/')) rel += '/';
  return rel;
}

function addLanguageAlternates(canonicalPath) {
  const persianPath = canonicalPath.replace('/store/en/', '/store/').replace('/store/ar/', '/store/');
  const urls = {
    fa: 'https://tpe-co.ir' + persianPath,
    en: 'https://tpe-co.ir' + persianPath.replace(BASE, BASE + 'en/'),
    ar: 'https://tpe-co.ir' + persianPath.replace(BASE, BASE + 'ar/')
  };
  return LANGS.map((lang) => '<link rel="alternate" hreflang="' + lang + '" href="' + urls[lang] + '">').join('\n  ') +
    '\n  <link rel="alternate" hreflang="x-default" href="' + urls.fa + '">';
}

function legacyLanguageRedirect() {
  return `<script>(function(){var u=new URL(location.href),l=u.searchParams.get('lang');if(l!=='en'&&l!=='ar')return;u.searchParams.delete('lang');var p=u.pathname.replace(/\\/+/g,'/');if(p.indexOf('/fablab/store/')===-1)return;var base='/fablab/store/';if(p.indexOf(base+'en/')===0||p.indexOf(base+'ar/')===0)return;u.pathname=p.replace(base,base+l+'/');location.replace(u.pathname+u.search+u.hash);})();</script>`;
}

function localizeMarkup(markup, lang) {
  let html = markup;
  html = html.replace(/<([a-z][\w:-]*)([^>]*\bdata-i18n="([^"]+)"[^>]*)>([^<]*)<\/\1>/gi, (whole, tag, attrs, key) => {
    return '<' + tag + attrs + '>' + escapeHtml(translate(key, lang)) + '</' + tag + '>';
  });
  html = html.replace(/\bdata-i18n-(placeholder|aria-label|title|alt)="([^"]+)"/g, (whole, attr, key) => {
    const value = translate(key, lang);
    return 'data-i18n-' + attr + '="' + escapeHtml(key) + '" ' + attr + '="' + escapeHtml(value) + '"';
  });
  return html;
}

function localizeSwitcher(markup, lang, currentPath, fromDirectory) {
  const labels = SWITCH_LABEL;
  return markup.replace(/<button\b([^>]*\bdata-lang-option="(fa|en|ar)"[^>]*)>([\s\S]*?)<\/button>/g, (whole, attrs, option) => {
    const clean = attrs
      .replace(/\s+type="button"/g, '')
      .replace(/\s+aria-pressed="[^"]*"/g, '')
      .replace(/\s+href="[^"]*"/g, '');
    let target;
    if (currentPath.includes('/products/')) {
      const slug = currentPath.split('/products/')[1].split('/')[0];
      target = productPath(slug, option);
    } else if (currentPath.includes('/collections/')) {
      const key = currentPath.split('/collections/')[1].split('/')[0];
      target = collectionPath(key, option);
    } else {
      target = storePath(option);
    }
    const href = relativeUrl(fromDirectory, target);
    const current = option === lang ? ' aria-current="page"' : '';
    return '<a' + clean + ' href="' + escapeHtml(href) + '"' + current + '>' + labels[option] + '</a>';
  });
}

function pageLanguage(html, lang, currentPath, fromDirectory) {
  let output = localizeMarkup(html, lang);
  output = output.replace('<html lang="fa" dir="rtl">', '<html lang="' + lang + '" dir="' + DIRECTION[lang] + '">');
  output = localizeSwitcher(output, lang, currentPath, fromDirectory);
  output = output.replace('</head>', legacyLanguageRedirect() + '\n</head>');
  return output;
}

function priceLabel(product, lang) {
  const amount = product.price && product.price.amount;
  if (product.price_status === 'inquiry' || !product.price || product.price.status === 'quote' || amount == null) {
    return translate('store.pricePending', lang);
  }
  const value = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 0 }).format(amount);
  const currency = translate('common.currency', lang);
  return lang === 'en' ? value + ' ' + currency : value + ' ' + currency;
}

function imageMarkup(product, lang, manifest, assetsPrefix) {
  const entry = manifest.products && manifest.products[product.slug];
  const file = entry && entry.files && entry.files[0];
  if (!file) {
    return '<div class="ravand-placeholder ravand-placeholder--card" aria-hidden="true"><span class="ravand-placeholder__brand">RAVAND</span><span class="ravand-placeholder__label">' + escapeHtml(localized(product.name, lang)) + '</span></div>';
  }
  const url = assetsPrefix + 'images/products/' + product.slug + '/';
  const alt = localized(product.imageAlt, lang) || localized(product.name, lang);
  const variants = entry.webp && entry.webp[file] ? Object.values(entry.webp[file]).filter((item) => item.file && item.width).sort((a, b) => a.width - b.width) : [];
  const srcset = variants.map((item) => url + item.file + '?v=' + encodeURIComponent(entry.hashes && entry.hashes[file] || '') + ' ' + item.width + 'w').join(', ');
  const hash = entry.hashes && entry.hashes[file] ? '?v=' + encodeURIComponent(entry.hashes[file]) : '';
  const dimensions = entry.sizes && entry.sizes[file] ? ' width="' + entry.sizes[file].width + '" height="' + entry.sizes[file].height + '"' : '';
  const img = '<img src="' + url + file + hash + '" alt="' + escapeHtml(alt) + '"' + dimensions + ' loading="lazy" decoding="async" fetchpriority="auto">';
  return srcset ? '<picture><source type="image/webp" srcset="' + srcset + '" sizes="(min-width: 1180px) 300px, (min-width: 641px) 45vw, 92vw">' + img + '</picture>' : img;
}

function productCard(product, lang, manifest, assetsPrefix, pathPrefix) {
  const url = productPath(product.slug, lang);
  const href = relativeUrl(pathPrefix, url);
  const name = localized(product.name, lang);
  const summary = localized(product.summary, lang);
  const category = localized(product.category, lang);
  const collection = product.collection === 'partner'
    ? translate('collection.partner.name', lang)
    : translate('collection.' + product.collection + '.name', lang);
  const price = priceLabel(product, lang);
  const inquiry = product.price_status === 'inquiry' || !product.price || product.price.status === 'quote' || product.price.amount == null;
  const collectionMarkup = product.collection && product.collection !== 'partner'
    ? '<a class="product-card__collection" href="' + escapeHtml(relativeUrl(pathPrefix, collectionPath(product.collection, lang))) + '">' + escapeHtml(collection) + '</a><span class="product-card__sep" aria-hidden="true"> · </span>'
    : '';
  const image = imageMarkup(product, lang, manifest, assetsPrefix);
  return '<article class="product-card" data-product-id="' + escapeHtml(product.id) + '" data-collection="' + escapeHtml(product.collection || '') + '">' +
    '<a class="product-card__media" href="' + escapeHtml(href) + '" aria-label="' + escapeHtml(translate('common.viewDetails', lang) + ' — ' + name) + '">' + image +
    (inquiry ? '<span class="product-card__badge"><span class="badge badge--pending">' + escapeHtml(translate('store.inquiry', lang)) + '</span></span>' : '') + '</a>' +
    '<div class="product-card__body"><p class="product-card__cat">' + collectionMarkup + escapeHtml(category) + '</p>' +
    '<h3 class="product-card__title"><a href="' + escapeHtml(href) + '">' + escapeHtml(name) + '</a></h3>' +
    '<p class="product-card__summary">' + escapeHtml(summary) + '</p>' +
    '<div class="product-card__foot"><div class="product-card__price"><span class="price' + (inquiry ? ' price--pending' : '') + '">' + escapeHtml(price) + '</span></div>' +
    '<a class="product-card__details" href="' + escapeHtml(href) + '">' + escapeHtml(translate('common.viewDetails', lang)) + '</a></div></div></article>';
}

module.exports = {
  BASE, LANGS, LOCALE, OG_LOCALE, DIRECTION, ROOT, DICTIONARY, escapeHtml,
  localized, translate, storePath, productPath, collectionPath,
  relativeUrl, addLanguageAlternates, localizeMarkup, pageLanguage,
  priceLabel, imageMarkup, productCard
};
