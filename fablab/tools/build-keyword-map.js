'use strict';

const fs = require('fs');
const path = require('path');
const locales = require('./store-locales');

const ROOT = path.resolve(__dirname, '..');
const productsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/products.json'), 'utf8'));
const collectionsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/collections.json'), 'utf8'));
const categoriesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/categories.json'), 'utf8'));
const products = productsData.products || [];
const collections = collectionsData.collections || [];

function localized(value) {
  return Object.fromEntries(locales.LANGS.map((lang) => [lang, locales.localized(value, lang)]));
}

function generatedProductTitle(product, lang) {
  const collection = collections.find((item) => item.key === product.collection);
  const collectionName = collection ? locales.localized(collection.name, lang) : locales.translate('collection.partner.name', lang);
  const suffix = lang === 'fa' ? 'فروشگاه روند' : (lang === 'en' ? 'RAVAND Store' : 'متجر روند');
  return locales.localized(product.name, lang) + ' | ' + collectionName + ' | ' + suffix;
}

const entries = products.map((product) => {
  const category = categoriesData.categories.find((item) => item.key === product.categoryKey);
  const secondary = {};
  locales.LANGS.forEach((lang) => {
    secondary[lang] = Array.from(new Set([
      locales.localized(product.category, lang),
      category ? locales.localized(category.name, lang) : '',
      locales.localized(product.summary, lang)
    ].filter(Boolean)));
  });
  return {
    type: 'product',
    id: product.id,
    url: Object.fromEntries(locales.LANGS.map((lang) => [lang, locales.productPath(product.slug, lang)])),
    primaryKeyword: localized(product.name),
    secondaryKeywords: secondary,
    searchIntent: Object.fromEntries(locales.LANGS.map((lang) => [lang, lang === 'fa' ? 'یافتن محصول و بررسی قیمت یا ثبت درخواست' : (lang === 'en' ? 'Find the product and review price or submit an inquiry' : 'العثور على المنتج ومراجعة السعر أو إرسال استفسار')])),
    existingTitle: localized(product.seo && product.seo.title),
    recommendedTitle: Object.fromEntries(locales.LANGS.map((lang) => [lang, generatedProductTitle(product, lang)])),
    existingDescription: localized(product.seo && product.seo.description),
    recommendedDescription: localized(product.seo && product.seo.description),
    changeReason: 'Retain approved localized product copy; use the branded display identity with its collection and store in the generated page title.',
    evidence: 'Inferred from approved catalog names, category, collection, and descriptions; no search volume or ranking data asserted.'
  };
});

collections.forEach((collection) => {
  const short = localized(collection.short);
  entries.push({
    type: 'collection',
    id: collection.key,
    url: Object.fromEntries(locales.LANGS.map((lang) => [lang, locales.collectionPath(collection.key, lang)])),
    primaryKeyword: localized(collection.name),
    secondaryKeywords: Object.fromEntries(locales.LANGS.map((lang) => [lang, [locales.localized(collection.identity, lang), locales.localized(collection.short, lang)].filter(Boolean)])),
    searchIntent: Object.fromEntries(locales.LANGS.map((lang) => [lang, lang === 'fa' ? 'مرور داستان مجموعه و محصولات مرتبط' : (lang === 'en' ? 'Explore the collection story and its products' : 'استكشاف قصة المجموعة ومنتجاتها')])),
    existingTitle: { fa: '', en: '', ar: '' },
    recommendedTitle: Object.fromEntries(locales.LANGS.map((lang) => [lang, locales.localized(collection.name, lang) + ' | ' + (lang === 'fa' ? 'مجموعهٔ روند' : (lang === 'en' ? 'RAVAND Collection' : 'مجموعة روند'))])),
    existingDescription: { fa: '', en: '', ar: '' },
    recommendedDescription: short,
    approvedIntro: localized(collection.intro),
    changeReason: 'New editorial route; metadata uses the approved short collection description and links to the real members only.',
    evidence: 'Inferred from approved collection names, identity, short description, and introduction; no search volume or ranking data asserted.'
  });
});

locales.LANGS.forEach((lang) => {
  const title = locales.translate('store.pageTitle', lang) + ' | ' + locales.translate('store.title', lang);
  const description = locales.translate('store.schemaDescription', lang);
  entries.push({
    type: 'store',
    id: 'store-' + lang,
    url: { [lang]: locales.storePath(lang) },
    primaryKeyword: { fa: 'فروشگاه روند', en: 'RAVAND Store', ar: 'متجر روند' },
    secondaryKeywords: { [lang]: [locales.translate('store.title', lang)] },
    searchIntent: { [lang]: lang === 'fa' ? 'مرور و یافتن محصولات فروشگاه' : (lang === 'en' ? 'Browse and find store products' : 'تصفح منتجات المتجر والعثور عليها') },
    existingTitle: { [lang]: title },
    recommendedTitle: { [lang]: title },
    existingDescription: { [lang]: '' },
    recommendedDescription: { [lang]: description },
    changeReason: 'Static localized landing route with crawlable links to all products and approved collection pages.',
    evidence: 'Inferred from RAVAND brand and approved store/collection data; no search volume or ranking data asserted.'
  });
});

const output = {
  schema: 1,
  generatedFrom: ['assets/data/products.json', 'assets/data/categories.json', 'assets/data/collections.json'],
  evidenceNote: 'Keyword opportunities are inferred separately per language from approved catalog language and page intent. No Search Console export, search volume, difficulty, or ranking positions are included.',
  entries
};
fs.writeFileSync(path.join(ROOT, 'assets/data/seo-keyword-map.json'), JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log('Wrote ' + entries.length + ' inferred localized SEO keyword-map entries.');
