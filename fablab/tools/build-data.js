/* ==========================================================================
   RAVAND FabLab — build products.json from the supplied source list
   Usage: node fablab/tools/build-data.js "C:/path/to/fablab store.html"
   The source file is only used once; the repository source of truth is
   fablab/assets/data/products.json.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const source = process.argv[2];
if (!source) {
  console.error('Usage: node build-data.js <source-store.html>');
  process.exit(1);
}

const html = fs.readFileSync(source, 'utf8');

function readConst(name) {
  const at = html.indexOf('const ' + name + ' =');
  const atAlt = html.indexOf('const ' + name + '=');
  const start = at >= 0 ? at : atAlt;
  if (start < 0) throw new Error('Missing ' + name);
  const eq = html.indexOf('=', start) + 1;
  const open = html.indexOf('[', eq) >= 0 && html.indexOf('[', eq) < html.indexOf('{', eq) ? '[' : '{';
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;
  for (let i = eq; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) { escaped = false; }
      else if (ch === '\\') { escaped = true; }
      else if (ch === quote) { inString = false; }
      continue;
    }
    if (ch === '"' || ch === "'") { inString = true; quote = ch; continue; }
    if (ch === open) depth++;
    if (ch === close) {
      depth--;
      if (depth === 0) {
        return JSON.parse(html.slice(html.indexOf(open, eq), i + 1));
      }
    }
  }
  throw new Error('Unclosed ' + name);
}

const raw = readConst('PRODUCTS');
const catEn = readConst('CAT_EN');
const catAr = readConst('CAT_AR');

/* Locally authored copy, category assignments and purchase options must
   survive a rebuild from the external price list. We merge by slug. */
const dataDir = path.resolve(__dirname, '..', 'assets', 'data');
const existingBySlug = {};
try {
  const previous = JSON.parse(fs.readFileSync(path.join(dataDir, 'products.json'), 'utf8'));
  (previous.products || []).forEach((item) => {
    existingBySlug[item.slug] = item;
  });
} catch (e) {
  /* first run: no local copy yet */
}

function copyLocal(previous) {
  const out = {};
  if (!previous) return out;
  ['description', 'technical', 'seo', 'featured', 'categoryKeys', 'contentReview',
    'woodBaseOptions', 'woodBaseReview'].forEach((key) => {
    if (previous[key] !== undefined) out[key] = previous[key];
  });
  return out;
}

const categoryOrder = [];
const keyByFa = {};

function slugify(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function categoryKey(fa, en) {
  if (keyByFa[fa]) return keyByFa[fa];
  const base = slugify(en) || slugify(fa) || 'collection';
  let key = base;
  let n = 2;
  while (Object.keys(keyByFa).some((k) => keyByFa[k] === key)) {
    key = base + '-' + n;
    n += 1;
  }
  keyByFa[fa] = key;
  return key;
}

const products = raw.map((p, index) => {
  const priced = p.sale !== null && p.sale !== undefined;
  const cat = {
    fa: p.category.fa,
    en: catEn[p.category.fa] || p.category.en || p.category.fa,
    ar: catAr[p.category.fa] || p.category.ar || p.category.fa
  };
  if (categoryOrder.indexOf(p.category.fa) === -1) categoryOrder.push(p.category.fa);
  return Object.assign({
    id: p.id,
    slug: p.id,
    order: index + 1,
    name: {
      fa: p.name.fa,
      en: p.name.en,
      ar: p.name.ar
    },
    category: cat,
    categoryKey: categoryKey(p.category.fa, cat.en),
    summary: {
      fa: '«' + p.name.fa + '» از مجموعهٔ ' + cat.fa + ' فروشگاه روند است. برای قیمت، موجودی و ثبت درخواست، این محصول را به سبد درخواست اضافه کنید یا در واتساپ پیام بدهید.',
      en: p.name.en + ' — a piece from the ' + cat.en + ' collection at the RAVAND store. Add it to your request or message us on WhatsApp for pricing, availability and details.',
      ar: '«' + p.name.ar + '» من مجموعة ' + cat.ar + ' في متجر روند. أضفه إلى طلبك أو راسلنا على واتساب للسعر والتوفر والتفاصيل.'
    },
    description: {
      fa: '',
      en: '',
      ar: ''
    },
    technical: {
      dimensions: { fa: '', en: '', ar: '' },
      weight: { fa: '', en: '', ar: '' },
      material: { fa: '', en: '', ar: '' },
      productionMethod: { fa: '', en: '', ar: '' },
      use: { fa: '', en: '', ar: '' },
      customization: { fa: '', en: '', ar: '' },
      specifications: []
    },
    seo: {
      title: { fa: '', en: '', ar: '' },
      description: { fa: '', en: '', ar: '' }
    },
    price: {
      status: priced ? 'priced' : 'quote',
      min: p.min,
      compareAt: p.max,
      amount: p.sale,
      discount: p.discount
    },
    availability: 'made-to-order',
    images: [],
    featured: index < 8
  }, copyLocal(existingBySlug[p.id]));
});

const categories = categoryOrder.map((key, i) => ({
  key: keyByFa[key] || categoryKey(key, catEn[key] || key),
  name: {
    fa: key,
    en: catEn[key] || key,
    ar: catAr[key] || key
  },
  order: i + 1
}));

const out = {
  schema: 2,
  updated: '2026-12-12',
  currency: 'IRT',
  note: 'Prices are in Toman and come from the supplied RAVAND store list. Product photographs are PNG files under assets/images/products/{slug}/ (slots 1.png–3.png); assets/data/product-images.json lists files that actually exist. Locally authored stories, technical details, SEO fields, category assignments, content review notes and wood base options are preserved by slug.',
  products
};

const catOut = {
  schema: 1,
  updated: '2026-12-12',
  categories
};

const outputDir = path.resolve(__dirname, '..', 'assets', 'data');
fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, 'products.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(outputDir, 'categories.json'), JSON.stringify(catOut, null, 2) + '\n', 'utf8');
console.log('Wrote ' + products.length + ' products and ' + categories.length + ' categories to ' + outputDir);
