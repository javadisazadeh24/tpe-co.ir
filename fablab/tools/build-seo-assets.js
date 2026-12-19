'use strict';
const fs = require('fs');
const path = require('path');
const storeDir = path.resolve(__dirname, '../store');
const root = path.resolve(__dirname, '..');
const productsData = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/products.json'), 'utf8'));
const collectionsData = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/collections.json'), 'utf8'));
const locales = require('./store-locales');
const productUpdated = productsData.updated;
const collectionUpdated = collectionsData.updated;

function pageFor(pathname, lastmod, siblings) {
  const file = pathname.endsWith('/') ? path.join(root, pathname.replace(/^\/fablab\//, ''), 'index.html') : path.join(root, pathname.replace(/^\/fablab\//, ''));
  if (!fs.existsSync(file)) throw new Error('Cannot add missing store URL to sitemap: ' + pathname + ' (' + file + ')');
  const alternates = siblings.map((alternate) => '    <xhtml:link rel="alternate" hreflang="' + alternate.lang + '" href="https://tpe-co.ir' + alternate.path + '" />').join('\n');
  return '  <url>\n    <loc>https://tpe-co.ir' + pathname + '</loc>\n    <lastmod>' + lastmod + '</lastmod>\n' + alternates + '\n  </url>';
}

function localizedSet(pathForLang, lastmod) {
  const siblings = locales.LANGS.map((lang) => ({ lang, path: pathForLang(lang) }));
  siblings.push({ lang: 'x-default', path: pathForLang('fa') });
  return locales.LANGS.map((lang) => pageFor(pathForLang(lang), lastmod, siblings));
}

const entries = [];
entries.push(...localizedSet((lang) => locales.storePath(lang), productUpdated));
productsData.products.forEach((product) => {
  entries.push(...localizedSet((lang) => locales.productPath(product.slug, lang), productUpdated));
});
collectionsData.collections.forEach((collection) => {
  entries.push(...localizedSet((lang) => locales.collectionPath(collection.key, lang), collectionUpdated));
});

function sitemap() {
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    entries.join('\n') + '\n</urlset>\n';
}

/* Default: write only the store-scoped sitemap, inside the permitted scope.
   Root-level sitemap.xml / robots.txt are site-wide assets and are only
   touched when explicitly requested with --root. */
if (process.argv.includes('--root')) {
  throw new Error('Root SEO output is intentionally disabled for this store-scoped generator.');
} else {
  fs.writeFileSync(path.join(storeDir, 'sitemap.xml'), sitemap(), 'utf8');
  console.log('Wrote store/sitemap.xml with ' + entries.length + ' verified localized canonical routes (root files untouched).');
}
