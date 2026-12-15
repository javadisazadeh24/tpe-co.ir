/* ==========================================================================
   RAVAND FabLab — scan real product PNG files
   Usage: node fablab/tools/build-image-manifest.js
   Writes assets/data/product-images.json so pages only reference images that
   actually exist. No conversion, no invented files: PNG only.
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const IMAGES = path.join(ROOT, 'assets', 'images', 'products');
const OUT = path.join(ROOT, 'assets', 'data', 'product-images.json');

function pngSize(file) {
  const buffer = Buffer.alloc(24);
  const fd = fs.openSync(file, 'r');
  try {
    fs.readSync(fd, buffer, 0, 24, 0);
  } finally {
    fs.closeSync(fd);
  }
  if (buffer.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const products = {};

if (fs.existsSync(IMAGES)) {
  fs.readdirSync(IMAGES, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .forEach((entry) => {
      const dir = path.join(IMAGES, entry.name);
      const files = fs.readdirSync(dir)
        .filter((name) => /^[1-3]\.png$/i.test(name))
        .sort();

      if (!files.length) return;

      const sizes = {};
      const bytes = {};
      const hashes = {};
      files.forEach((name) => {
        const file = path.join(dir, name);
        const size = pngSize(file);
        if (size) sizes[name] = size;
        const contents = fs.readFileSync(file);
        bytes[name] = contents.length;
        hashes[name] = crypto.createHash('sha256').update(contents).digest('hex').slice(0, 16);
      });

      products[entry.name] = {
        cover: files[0],
        files,
        sizes,
        bytes,
        hashes
      };
    });
}

const manifest = {
  schema: 1,
  updated: new Date().toISOString().slice(0, 10),
  note: 'Generated from fablab/assets/images/products/. PNG only, slots 1.png–3.png. Do not edit by hand.',
  products
};
manifest.revision = crypto.createHash('sha256')
  .update(JSON.stringify(products))
  .digest('hex')
  .slice(0, 16);

fs.writeFileSync(OUT, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log('Wrote product-images.json — ' + Object.keys(products).length + ' products with images');
