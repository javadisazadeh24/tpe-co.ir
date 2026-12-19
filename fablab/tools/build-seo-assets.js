'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const storeDir = path.resolve(__dirname, '../store');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/data/products.json'), 'utf8'));
const storeUrls = [
  'https://tpe-co.ir/fablab/store/',
  ...data.products.map((p) => 'https://tpe-co.ir/fablab/store/products/' + p.slug + '/')
];

function sitemap(urls) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((url) => '  <url><loc>' + url + '</loc></url>').join('\n') + '\n</urlset>\n';
}

/* Default: write only the store-scoped sitemap, inside the permitted scope.
   Root-level sitemap.xml / robots.txt are site-wide assets and are only
   touched when explicitly requested with --root. */
if (process.argv.includes('--root')) {
  const urls = [
    'https://tpe-co.ir/',
    'https://tpe-co.ir/fablab/',
    ...storeUrls
  ];
  fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemap(urls), 'utf8');
  fs.writeFileSync(path.join(root, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://tpe-co.ir/sitemap.xml\n', 'utf8');
  console.log('Wrote root robots.txt and sitemap.xml with ' + urls.length + ' canonical routes.');
} else {
  fs.writeFileSync(path.join(storeDir, 'sitemap.xml'), sitemap(storeUrls), 'utf8');
  console.log('Wrote store/sitemap.xml with ' + storeUrls.length + ' store routes (root files untouched).');
}
