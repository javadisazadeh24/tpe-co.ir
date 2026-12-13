'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/data/products.json'), 'utf8'));
const urls = [
  'https://tpe-co.ir/',
  'https://tpe-co.ir/fablab/',
  'https://tpe-co.ir/fablab/store/',
  ...data.products.map((p) => 'https://tpe-co.ir/fablab/store/products/' + p.slug + '/')
];
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((url) => '  <url><loc>' + url + '</loc></url>').join('\n') + '\n</urlset>\n';
fs.writeFileSync(path.join(root, 'sitemap.xml'), xml, 'utf8');
fs.writeFileSync(path.join(root, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://tpe-co.ir/sitemap.xml\n', 'utf8');
console.log('Wrote robots.txt and sitemap.xml with ' + urls.length + ' canonical routes.');
