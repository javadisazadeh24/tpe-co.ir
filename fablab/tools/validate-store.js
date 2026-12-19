'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://tpe-co.ir';
const BASE = '/fablab/';
const langs = ['fa', 'en', 'ar'];
const productsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/products.json'), 'utf8'));
const categoriesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/categories.json'), 'utf8'));
const collectionsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/collections.json'), 'utf8'));
const imagesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/product-images.json'), 'utf8'));
const products = productsData.products || [];
const collections = collectionsData.collections || [];
const bySlug = Object.fromEntries(products.map((product) => [product.slug, product]));
const errors = [];
let pageCount = 0;
let internalReferenceCount = 0;
let imageReferenceCount = 0;

function fail(message) { errors.push(message); }
function expectedRoute(type, key, lang) {
  const localePrefix = lang === 'fa' ? '' : lang + '/';
  if (type === 'store') return '/fablab/store/' + localePrefix;
  if (type === 'product') return '/fablab/store/' + localePrefix + 'products/' + key + '/';
  return '/fablab/store/' + localePrefix + 'collections/' + key + '/';
}
function fileForUrl(urlLike) {
  const url = new URL(urlLike, ORIGIN);
  if (url.origin !== ORIGIN || !url.pathname.startsWith(BASE)) return null;
  const relative = decodeURIComponent(url.pathname.slice(BASE.length));
  let candidate = path.join(ROOT, relative);
  if (!path.extname(candidate)) candidate = path.join(candidate, 'index.html');
  return candidate;
}
function pageFile(type, key, lang) {
  const route = expectedRoute(type, key, lang);
  return fileForUrl(ORIGIN + route);
}
function readPage(type, key, lang) {
  const file = pageFile(type, key, lang);
  if (!file || !fs.existsSync(file)) {
    fail('Missing page: ' + expectedRoute(type, key, lang));
    return '';
  }
  pageCount++;
  return fs.readFileSync(file, 'utf8');
}
function attr(html, selector) {
  const match = html.match(selector);
  return match ? match[1] : '';
}
function getJsonLd(html, route) {
  const match = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/i);
  if (!match) { fail('Missing JSON-LD: ' + route); return null; }
  try { return JSON.parse(match[1]); }
  catch (error) { fail('Invalid JSON-LD: ' + route + ' — ' + error.message); return null; }
}
function checkAlternates(html, route, expectedCanonical) {
  const links = Array.from(html.matchAll(/<link rel="alternate" hreflang="(fa|en|ar|x-default)" href="([^"]+)"\s*\/?\s*>/g));
  const map = Object.fromEntries(links.map((match) => [match[1], match[2]]));
  if (Object.keys(map).length !== 4) fail('Expected four hreflang references: ' + route);
  if (map['x-default'] !== expectedCanonical.fa) fail('Incorrect x-default: ' + route);
  for (const lang of langs) {
    if (map[lang] !== expectedCanonical[lang]) fail('Incorrect ' + lang + ' hreflang on ' + route);
    if (String(map[lang] || '').includes('?')) fail('Query-string hreflang: ' + route);
  }
}
function checkLocalizedPage(html, route, lang, expectedCanonical, expectedH1, titleSet, descriptionSet) {
  if (!html) return;
  if (!html.includes('<html lang="' + lang + '" dir="' + (lang === 'en' ? 'ltr' : 'rtl') + '">')) fail('Wrong html lang/dir: ' + route);
  const title = attr(html, /<title>([\s\S]*?)<\/title>/i).trim();
  const description = attr(html, /<meta name="description" content="([^"]*)"/i);
  const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/i);
  const ogUrl = attr(html, /<meta property="og:url" content="([^"]+)"/i);
  const h1 = Array.from(html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi));
  if (!title) fail('Missing title: ' + route);
  if (!description) fail('Missing description: ' + route);
  if (titleSet.has(title)) fail('Duplicate title in ' + lang + ': ' + title);
  if (descriptionSet.has(description)) fail('Duplicate description in ' + lang + ': ' + route);
  titleSet.add(title);
  descriptionSet.add(description);
  if (canonical !== ORIGIN + expectedCanonical[lang]) fail('Canonical mismatch: ' + route + ' → ' + canonical);
  if (ogUrl !== canonical) fail('og:url differs from canonical: ' + route);
  if (h1.length !== 1) fail('Expected one H1: ' + route + ' (' + h1.length + ')');
  const plainH1 = h1[0] ? decodeEntities(h1[0][1].replace(/<[^>]+>/g, '').trim()) : '';
  if (expectedH1 && plainH1 !== expectedH1) fail('H1 does not match localized identity: ' + route);
  if (/noindex/i.test(attr(html, /<meta name="robots" content="([^"]+)"/i))) fail('Index page is noindex: ' + route);
  checkAlternates(html, route, Object.fromEntries(langs.map((language) => [language, ORIGIN + expectedCanonical[language]])));
  const switchLinks = Array.from(html.matchAll(/<a\b[^>]*data-lang-option="(fa|en|ar)"[^>]*href="([^"]+)"/g));
  const switchMap = new Map();
  for (const [, switchLang, href] of switchLinks) {
    const resolved = new URL(href, ORIGIN + route).pathname;
    if (resolved !== expectedCanonical[switchLang]) fail('Language switcher loses page context: ' + route + ' → ' + resolved);
    switchMap.set(switchLang, resolved);
  }
  if (langs.some((switchLang) => !switchMap.has(switchLang))) fail('Language switcher missing static links: ' + route);
}
function decodeEntities(value) {
  return value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (match, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (match, code) => String.fromCodePoint(parseInt(code, 16)));
}
function checkLocalReferences(html, route) {
  const refs = [];
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) refs.push(match[1]);
  for (const match of html.matchAll(/\bsrcset="([^"]+)"/g)) {
    match[1].split(',').forEach((item) => refs.push(item.trim().split(/\s+/)[0]));
  }
  for (const ref of refs) {
    if (!ref || ref.startsWith('#') || /^(?:mailto:|tel:|sms:|javascript:|data:)/i.test(ref)) continue;
    let url;
    try { url = new URL(ref, ORIGIN + route); } catch { fail('Malformed link: ' + route + ' ' + ref); continue; }
    if (url.origin !== ORIGIN || !url.pathname.startsWith(BASE)) continue;
    const file = fileForUrl(url.href);
    if (!file || !fs.existsSync(file)) fail('Broken local reference: ' + route + ' → ' + ref + ' (' + file + ')');
    else internalReferenceCount++;
    if (/\.(?:png|jpe?g|webp|svg|avif)$/i.test(url.pathname)) imageReferenceCount++;
  }
}

const ids = products.map((product) => product.id);
const slugs = products.map((product) => product.slug);
if (products.length !== 51) fail('Catalog product count is ' + products.length + ', expected 51.');
if (new Set(ids).size !== products.length) fail('Duplicate product IDs found.');
if (new Set(slugs).size !== products.length) fail('Duplicate product slugs found.');
if (products.filter((product) => product.price && product.price.status === 'priced' && product.price.amount != null).length !== 47) fail('Expected 47 priced products.');
const inquiryIds = ['chabahar-martian-mountains', 'hajizadeh-figure', 'persian-pomegranate-lady', 'multifunction-clipboard'];
for (const id of inquiryIds) {
  const product = products.find((item) => item.id === id);
  if (!product || !product.price || product.price.status !== 'quote' || product.price.amount != null) fail('Inquiry-only status/amount mismatch: ' + id);
}
if (collections.length !== 6) fail('Expected six editorial collections.');
const expectedCollections = ['faith', 'power', 'myth', 'beyond', 'silence', 'orbit'];
if (expectedCollections.some((key) => !collections.some((collection) => collection.key === key))) fail('Approved collection set mismatch.');
const partner = products.find((product) => product.id === 'touch-switch-partner');
if (!partner || partner.collection !== 'partner' || partner.partner !== true) fail('Partner product is not separate from editorial collections.');
if (products.find((product) => product.id === 'male-doctor-line-art')?.collection !== 'faith') fail('male-doctor-line-art is not in FAITH.');
if (!(products.find((product) => product.id === 'sorting-hat')?.categoryKeys || []).includes('figures-and-decor')) fail('Sorting hat category mapping changed.');
if (products.find((product) => product.id === 'muhammad-calligraphy-wall-art')?.price?.amount !== 480000) fail('Confirmed Muhammad calligraphy price changed.');
if (categoriesData.categories.length !== 19) fail('Expected 19 technical categories.');
if (products.some((product) => /موجودی\s*۱۰\s*عدد/.test(JSON.stringify(product)))) fail('Obsolete touch-switch quantity remains in source product data.');

const noPhotoIds = products.filter((product) => !(imagesData.products && imagesData.products[product.slug] && imagesData.products[product.slug].files && imagesData.products[product.slug].files.length)).map((product) => product.id).sort();
const approvedNoPhoto = ['chabahar-martian-mountains', 'mawkeb-sculpture', 'decorative-persian-sword', 'male-doctor-line-art', 'lazy-dog-dashboard', 'g-class-keychain'].sort();
if (JSON.stringify(noPhotoIds) !== JSON.stringify(approvedNoPhoto)) fail('Real-photo gap set differs from approved manifest expectation: ' + noPhotoIds.join(', '));
for (const [slug, entry] of Object.entries(imagesData.products || {})) {
  for (const file of entry.files || []) {
    const actual = path.join(ROOT, 'assets/images/products', slug, file);
    if (!fs.existsSync(actual)) fail('Manifest image is missing: ' + slug + '/' + file);
    for (const variant of Object.values(entry.webp && entry.webp[file] || {})) {
      if (!fs.existsSync(path.join(ROOT, 'assets/images/products', slug, variant.file))) fail('Manifest WebP is missing: ' + slug + '/' + variant.file);
    }
  }
}

const titleSets = Object.fromEntries(langs.map((lang) => [lang, new Set()]));
const descriptionSets = Object.fromEntries(langs.map((lang) => [lang, new Set()]));
const pagesForSitemap = [];
for (const lang of langs) {
  const route = expectedRoute('store', '', lang);
  const html = readPage('store', '', lang);
  const canonical = Object.fromEntries(langs.map((l) => [l, expectedRoute('store', '', l)]));
  checkLocalizedPage(html, route, lang, canonical, null, titleSets[lang], descriptionSets[lang]);
  checkLocalReferences(html, route);
  const productLinks = Array.from(html.matchAll(/href="([^"]*products\/[a-z0-9-]+\/)"/g));
  const slugsFound = new Set(productLinks.map((match) => match[1].match(/products\/([a-z0-9-]+)\/$/)[1]));
  if (slugsFound.size !== products.length) fail('Static store does not link to every product (' + lang + ').');
  const tree = getJsonLd(html, route);
  if (tree) {
    const pageNode = (tree['@graph'] || []).find((node) => node['@type'] === 'CollectionPage');
    if (!pageNode || pageNode.inLanguage !== lang || pageNode.mainEntity.numberOfItems !== 51) fail('Store JSON-LD mismatch: ' + route);
  }
  pagesForSitemap.push(route);
}

for (const product of products) {
  for (const lang of langs) {
    const route = expectedRoute('product', product.slug, lang);
    const html = readPage('product', product.slug, lang);
    const canonical = Object.fromEntries(langs.map((l) => [l, expectedRoute('product', product.slug, l)]));
    checkLocalizedPage(html, route, lang, canonical, product.name[lang], titleSets[lang], descriptionSets[lang]);
    checkLocalReferences(html, route);
    if (!html.includes('id="product-page-data"')) fail('Missing page-scoped product data: ' + route);
    if (/Date\.now\(\)|cache:\s*['"]no-store['"]/.test(html)) fail('Unstable data-fetch behavior on product page: ' + route);
    if (/موجودی\s*۱۰\s*عدد/.test(html)) fail('Obsolete stock statement in generated page: ' + route);
    const visibleHtml = html.replace(/<script type="application\/json" id="product-page-data">[\s\S]*?<\/script>/, '');
    if (/compareAt|discount|AggregateRating|Review|PreOrder/.test(visibleHtml)) fail('Prohibited sale/review/availability markup in generated page: ' + route);
    const tree = getJsonLd(html, route);
    if (tree) {
      const graph = tree['@graph'] || [];
      const schemaProduct = graph.find((node) => node['@type'] === 'Product');
      const breadcrumb = graph.find((node) => node['@type'] === 'BreadcrumbList');
      const offer = schemaProduct && schemaProduct.offers;
      if (!schemaProduct || schemaProduct.name !== product.name[lang] || !breadcrumb) fail('Product JSON-LD mismatch: ' + route);
      if (inquiryIds.includes(product.id) && offer) fail('Inquiry-only product has an Offer: ' + route);
      if (!inquiryIds.includes(product.id) && (!offer || offer.priceCurrency !== 'IRR' || offer.price !== product.price.amount * 10 || Object.prototype.hasOwnProperty.call(offer, 'availability'))) fail('Priced Product Offer mismatch or unverified availability: ' + route);
      if (noPhotoIds.includes(product.id) && schemaProduct.image) fail('Image in Product schema should only be included for real photos: ' + route);
      for (const image of schemaProduct && schemaProduct.image || []) {
        if (!fs.existsSync(fileForUrl(image))) fail('Missing Product schema image: ' + image);
      }
    }
    pagesForSitemap.push(route);
  }
}

for (const collection of collections) {
  const members = products.filter((product) => product.collection === collection.key);
  if (!members.length) fail('Empty editorial collection: ' + collection.key);
  for (const lang of langs) {
    const route = expectedRoute('collection', collection.key, lang);
    const html = readPage('collection', collection.key, lang);
    const canonical = Object.fromEntries(langs.map((l) => [l, expectedRoute('collection', collection.key, l)]));
    checkLocalizedPage(html, route, lang, canonical, collection.name[lang], titleSets[lang], descriptionSets[lang]);
    checkLocalReferences(html, route);
    for (const member of members) {
      if (!html.includes('products/' + member.slug + '/')) fail('Collection page omits actual member ' + member.slug + ': ' + route);
    }
    const tree = getJsonLd(html, route);
    if (tree) {
      const pageNode = (tree['@graph'] || []).find((node) => node['@type'] === 'CollectionPage');
      if (!pageNode || pageNode.inLanguage !== lang || pageNode.mainEntity.numberOfItems !== members.length) fail('Collection JSON-LD mismatch: ' + route);
    }
    pagesForSitemap.push(route);
  }
}

const obsoleteText = /موجودی\s*۱۰\s*عدد/;
for (const directory of ['assets/data', 'store', 'tools']) {
  function scan(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) scan(file);
      else if (/\.(?:html|json|js|md|xml|txt)$/i.test(entry.name) && obsoleteText.test(fs.readFileSync(file, 'utf8'))) fail('Obsolete stock wording remains in ' + path.relative(ROOT, file));
    }
  }
  scan(path.join(ROOT, directory));
}

const sitemapFile = path.join(ROOT, 'store/sitemap.xml');
if (!fs.existsSync(sitemapFile)) fail('Store sitemap is missing.');
else {
  const xml = fs.readFileSync(sitemapFile, 'utf8');
  const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]);
  if (urls.length !== 174) fail('Sitemap count is ' + urls.length + ', expected 174.');
  if (new Set(urls).size !== urls.length) fail('Sitemap contains duplicate URLs.');
  if (urls.some((url) => url.includes('?'))) fail('Sitemap contains a query URL.');
  for (const url of urls) {
    const file = fileForUrl(url);
    if (!file || !fs.existsSync(file)) fail('Sitemap URL is missing a generated file: ' + url);
  }
  if (!xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"') || !xml.includes('hreflang="x-default"')) fail('Sitemap is missing language alternates.');
}

const expectedPageCount = 3 + products.length * 3 + collections.length * 3;
if (pageCount !== expectedPageCount) fail('Generated page count is ' + pageCount + ', expected ' + expectedPageCount + '.');
if (errors.length) {
  console.error('Validation failed with ' + errors.length + ' issue(s):');
  errors.forEach((error) => console.error(' - ' + error));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({
    result: 'PASS',
    products: products.length,
    priced: products.filter((product) => product.price.amount != null).length,
    inquiryOnly: inquiryIds.length,
    technicalCategories: categoriesData.categories.length,
    collections: collections.length,
    noPhotoProducts: noPhotoIds,
    localizedIndexablePages: pageCount,
    sitemapUrls: 174,
    internalReferencesChecked: internalReferenceCount,
    localImageReferencesChecked: imageReferenceCount,
    keywordMapEntries: fs.existsSync(path.join(ROOT, 'assets/data/seo-keyword-map.json'))
      ? (JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/seo-keyword-map.json'), 'utf8')).entries || []).length
      : 0
  }, null, 2));
}
