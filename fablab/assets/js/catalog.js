/* ==========================================================================
   RAVAND FabLab — catalogue renderer
   Shared card, price, responsive picture and placeholder markup for the
   store, collection and product pages. Depends on config.js, i18n.js,
   placeholder.js (optional but loaded by store pages) and app.js.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAVAND_CONFIG;
  var R = window.RAVAND;
  var manifest = null;

  function t(key, l) { return R.t(key, l); }
  function esc(value) { return R.escapeHtml(value); }
  function lang() { return R.lang || CFG.defaultLang; }

  function nameOf(product, l) {
    return product.name[l || lang()] || product.name.fa || product.name.en || '';
  }

  function categoryOf(product, l) {
    return product.category[l || lang()] || product.category.fa || '';
  }

  function collectionKey(product) {
    return product.collection || '';
  }

  function collectionOf(product, l) {
    var key = collectionKey(product);
    if (!key) return '';
    var value = t('collection.' + key + '.name', l || lang());
    return value && value !== 'collection.' + key + '.name' ? value : key;
  }

  function altOf(product, file, l, index) {
    var base = '';
    if (product.imageAlt && typeof product.imageAlt === 'object') {
      base = product.imageAlt[l || lang()] || product.imageAlt.fa || '';
    }
    if (!base) base = nameOf(product, l);
    if (index && index > 0) {
      base += ' — ' + t('product.gallery', l) + ' ' + R.formatNumber(index + 1, l);
    }
    return base;
  }

  function entryOf(product) {
    return manifest ? manifest[product.slug] : null;
  }

  function imageUrl(product, file) {
    var entry = entryOf(product);
    var hash = entry && entry.hashes && entry.hashes[file];
    return CFG.productImage(product.slug, file) + (hash ? '?v=' + encodeURIComponent(hash) : '');
  }

  function setImageManifest(map) {
    manifest = map && map.products ? map.products : (map || null);
  }

  /* Only files that exist on disk (from product-images.json) are returned.
     Before the manifest arrives, fall back to the declared slots. */
  function filesOf(product) {
    var entry = manifest ? manifest[product.slug] : null;
    if (entry && entry.files && entry.files.length) return entry.files.slice();
    if (manifest) return [];
    return product.images && product.images.length ? product.images.slice() : [];
  }

  function sizeOf(product, file) {
    var entry = entryOf(product);
    return entry && entry.sizes ? entry.sizes[file] || null : null;
  }

  function webpVariants(product, file) {
    var entry = entryOf(product);
    var map = entry && entry.webp ? entry.webp[file] : null;
    if (!map) return [];
    return Object.keys(map)
      .map(function (width) { return map[width]; })
      .filter(function (variant) { return variant && variant.file && variant.width; })
      .sort(function (a, b) { return a.width - b.width; });
  }

  function variantUrl(product, file, variant) {
    var entry = entryOf(product);
    var hash = entry && entry.hashes && entry.hashes[file];
    return CFG.productImage(product.slug, variant.file) + (hash ? '?v=' + encodeURIComponent(hash) : '');
  }

  function srcsetOf(product, file) {
    return webpVariants(product, file).map(function (variant) {
      return variantUrl(product, file, variant) + ' ' + variant.width + 'w';
    }).join(', ');
  }

  /* Responsive <picture>: WebP srcset from the generated variants, original
     PNG/JPEG as the <img> fallback. Width/height always come from the real
     image file, so the box keeps its ratio before load. */
  function picture(product, file, options) {
    var o = options || {};
    var l = o.lang || lang();
    var size = sizeOf(product, file);
    var sizes = o.sizes || '(min-width: 1180px) 300px, (min-width: 641px) 45vw, 92vw';
    var srcset = srcsetOf(product, file);
    var dimensions = size ? ' width="' + size.width + '" height="' + size.height + '"' : '';
    var loading = o.loading || 'lazy';
    var priority = o.fetchpriority || (loading === 'eager' ? 'high' : 'auto');
    var className = o.className ? ' class="' + esc(o.className) + '"' : '';
    var alt = o.alt !== undefined ? o.alt : altOf(product, file, l, o.index);
    var img = '<img' + className + ' src="' + esc(imageUrl(product, file)) + '" alt="' + esc(alt) + '"' +
      dimensions + ' loading="' + loading + '" decoding="async" fetchpriority="' + priority + '" data-catalog-image>';
    if (!srcset) return img;
    return '<picture>' +
      '<source type="image/webp" srcset="' + esc(srcset) + '" sizes="' + esc(sizes) + '">' +
      img +
      '</picture>';
  }

  function placeholder(className) {
    var P = window.RAVAND_PLACEHOLDER;
    if (!P) return '';
    return P.markup({
      logo: CFG.base + 'assets/brand/ravand-logo.png',
      className: className || '',
      label: t('brand.mark'),
      labelKey: 'brand.mark'
    });
  }

  function firstImage(product) {
    var files = filesOf(product);
    return files.length ? imageUrl(product, files[0]) : '';
  }

  /* Small WebP rendition for the cart drawer; falls back to the source image. */
  function thumbImage(product) {
    var files = filesOf(product);
    if (!files.length) return '';
    var variants = webpVariants(product, files[0]);
    if (!variants.length) return imageUrl(product, files[0]);
    var pick = variants.filter(function (v) { return v.width >= 480; })[0] || variants[variants.length - 1];
    return variantUrl(product, files[0], pick);
  }

  function hasImages(product) {
    return filesOf(product).length > 0;
  }

  function formatNumberLocale(value, l) {
    try {
      return new Intl.NumberFormat(CFG.locale[l || lang()] || 'en-US', { maximumFractionDigits: 1 }).format(value);
    } catch (e) {
      return String(value);
    }
  }

  function discountText(product, l) {
    var d = product.price && product.price.discount;
    if (!d || !product.price.amount) return '';
    return t('store.discountValue', l).replace('{n}', formatNumberLocale(d, l));
  }

  function badge(product, l) {
    var p = product.price || {};
    if (product.price_status === 'inquiry' || p.status === 'quote' || p.amount == null) {
      return '<span class="badge badge--pending">' + esc(t('store.inquiry', l)) + '</span>';
    }
    if (p.discount) {
      return '<span class="badge badge--discount">' +
        esc(t('store.percentOff', l).replace('{n}', formatNumberLocale(p.discount, l))) + '</span>';
    }
    return '';
  }

  function price(product, options) {
    var o = options || {};
    var l = o.lang || lang();
    var p = product.price || {};
    if (product.price_status === 'inquiry' || p.status === 'quote' || p.amount == null) {
      return '' +
        '<span class="price price--pending">' + esc(t('store.pricePending', l)) + '</span>' +
        '<span class="price__note">' + esc(t('store.pricePendingNote', l)) + '</span>';
    }
    var compare = p.compareAt && p.compareAt > p.amount
      ? '<span class="price__compare">' + esc(R.formatPrice(p.compareAt, l)) + '</span>'
      : '';
    var discount = '';
    if (o.discount !== false && p.discount) {
      discount = '<span class="price__discount">' +
        esc(t('store.percentOff', l).replace('{n}', formatNumberLocale(p.discount, l))) + '</span>';
    }
    return '<span class="price">' + esc(R.formatPrice(p.amount, l)) + '</span>' + compare + discount;
  }

  function art(product, options) {
    var o = options || {};
    var index = String(product.order || 0);
    if (index.length < 2) index = '0' + index;
    var latin = (product.category && product.category.en ? product.category.en : '').toUpperCase();
    var letter = (product.name && product.name.en ? product.name.en : product.slug || 'R')
      .trim().charAt(0).toUpperCase();
    var motif = (product.order || 1) % 4;
    return '' +
      '<div class="product-art' + (o.className ? ' ' + o.className : '') + '" data-motif="' + motif + '" aria-hidden="true">' +
        '<span class="product-art__grid"></span>' +
        '<span class="product-art__index">' + esc(index) + '</span>' +
        '<span class="product-art__letter">' + esc(letter) + '</span>' +
        '<svg class="product-art__lines" viewBox="0 0 400 500" preserveAspectRatio="none">' +
          '<circle cx="200" cy="250" r="142" />' +
          '<ellipse cx="200" cy="250" rx="186" ry="62" transform="rotate(-28 200 250)" />' +
          '<path d="M-30 382C84 318 152 436 264 372s122-86 184-28" />' +
          '<path d="M-20 438C96 380 168 480 286 418s108-64 158-18" />' +
        '</svg>' +
        '<span class="product-art__category" dir="ltr">' + esc(latin) + '</span>' +
      '</div>';
  }

  function card(product, options) {
    var o = options || {};
    var l = o.lang || lang();
    var name = nameOf(product, l);
    var href = o.href || R.productUrl(product.slug);
    var files = filesOf(product);
    var file = files.length ? files[0] : '';
    var mediaInner = file
      ? art(product, { className: 'product-art--card' }) +
        picture(product, file, {
          lang: l,
          sizes: '(min-width: 1180px) 300px, (min-width: 641px) 45vw, 92vw'
        })
      : (placeholder('ravand-placeholder--card') || art(product, { className: 'product-art--card' }));
    var add = o.addButton === false ? '' :
      '<button class="product-card__add" type="button" data-catalog-add="' + esc(product.id) + '" ' +
        'aria-label="' + esc(t('store.addToRequest', l) + ' — ' + name) + '">' +
        '<svg aria-hidden="true"><use href="#icon-plus"></use></svg>' +
      '</button>';
    var collection = collectionOf(product, l);
    var cat = collection
      ? '<span class="product-card__collection">' + esc(collection) + '</span>' +
        '<span class="product-card__sep" aria-hidden="true"> · </span>' +
        '<span>' + esc(categoryOf(product, l)) + '</span>'
      : esc(categoryOf(product, l));

    return '' +
      '<article class="product-card" data-product-id="' + esc(product.id) + '" data-collection="' + esc(collectionKey(product)) + '">' +
        '<a class="product-card__media" href="' + esc(href) + '" aria-label="' + esc(t('common.viewDetails', l) + ' — ' + name) + '">' +
          mediaInner +
          '<span class="product-card__badge">' + badge(product, l) + '</span>' +
          '<span class="product-card__arrow" aria-hidden="true"><svg><use href="#icon-arrow"></use></svg></span>' +
        '</a>' +
        '<div class="product-card__body">' +
          '<p class="product-card__cat">' + cat + '</p>' +
          '<h3 class="product-card__title"><a href="' + esc(href) + '">' + esc(name) + '</a></h3>' +
          '<div class="product-card__foot">' +
            '<div class="product-card__price">' + price(product, { lang: l, discount: false }) + '</div>' +
            add +
          '</div>' +
          '<p class="product-card__status"><span class="dot" aria-hidden="true"></span>' +
            esc(t('store.madeToOrder', l)) + '</p>' +
        '</div>' +
      '</article>';
  }

  window.RAVAND_CATALOG = {
    art: art,
    card: card,
    price: price,
    badge: badge,
    discountText: discountText,
    nameOf: nameOf,
    categoryOf: categoryOf,
    collectionOf: collectionOf,
    collectionKey: collectionKey,
    altOf: altOf,
    picture: picture,
    placeholder: placeholder,
    srcsetOf: srcsetOf,
    webpVariants: webpVariants,
    imageUrl: imageUrl,
    firstImage: firstImage,
    thumbImage: thumbImage,
    filesOf: filesOf,
    sizeOf: sizeOf,
    hasImages: hasImages,
    setImageManifest: setImageManifest
  };
})();
