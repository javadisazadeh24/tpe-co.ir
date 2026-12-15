/* ==========================================================================
   RAVAND FabLab — catalogue renderer
   Shared card, price and fallback-art markup for the store and product pages.
   Depends on config.js, i18n.js and app.js.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAVAND_CONFIG;
  var R = window.RAVAND;
  var manifest = null;

  function t(key, lang) { return R.t(key, lang); }
  function esc(value) { return R.escapeHtml(value); }

  function lang() { return R.lang || CFG.defaultLang; }

  function nameOf(product, l) {
    return product.name[l || lang()] || product.name.fa || product.name.en || '';
  }

  function categoryOf(product, l) {
    return product.category[l || lang()] || product.category.fa || '';
  }

  function imageUrl(product, file) {
    var entry = manifest && manifest[product.slug];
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
    var entry = manifest ? manifest[product.slug] : null;
    return entry && entry.sizes ? entry.sizes[file] || null : null;
  }

  function firstImage(product) {
    var files = filesOf(product);
    return files.length ? imageUrl(product, files[0]) : '';
  }

  function hasImages(product) {
    return filesOf(product).length > 0;
  }

  function discountText(product, l) {
    var d = product.price && product.price.discount;
    if (!d || !product.price.amount) return '';
    var number;
    try {
      number = new Intl.NumberFormat(CFG.locale[l || lang()] || 'en-US', { maximumFractionDigits: 1 }).format(d);
    } catch (e) {
      number = String(d);
    }
    return t('store.discountValue', l).replace('{n}', number);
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

  function badge(product, l) {
    if (product.price && (product.price.status === 'quote' || product.price.amount == null)) {
      return '<span class="badge badge--pending">' + esc(t('store.pricePending', l)) + '</span>';
    }
    var d = discountText(product, l);
    return d ? '<span class="badge badge--discount">' + esc(d) + '</span>' : '';
  }

  function price(product, options) {
    var o = options || {};
    var l = o.lang || lang();
    var p = product.price || {};
    if (p.status === 'quote' || p.amount == null) {
      return '' +
        '<span class="price price--pending">' + esc(t('store.pricePending', l)) + '</span>' +
        '<span class="price__note">' + esc(t('store.pricePendingNote', l)) + '</span>';
    }
    var compare = p.compareAt && p.compareAt > p.amount
      ? '<span class="price__compare">' + esc(R.formatPrice(p.compareAt, l)) + '</span>'
      : '';
    var discount = o.withBadge ? discountText(product, l) : '';
    var discountMarkup = discount
      ? '<span class="price__discount">' + esc(discount) + '</span>'
      : '';
    return '<span class="price">' + esc(R.formatPrice(p.amount, l)) + '</span>' + compare + discountMarkup;
  }

  function card(product, options) {
    var o = options || {};
    var l = o.lang || lang();
    var name = nameOf(product, l);
    var href = o.href || R.productUrl(product.slug);
    var files = filesOf(product);
    var file = files.length ? files[0] : '';
    var size = file ? sizeOf(product, file) : null;
    var img = file
      ? '<img src="' + esc(imageUrl(product, file)) + '" alt="' + esc(name) + '"' +
          (size ? ' width="' + size.width + '" height="' + size.height + '"' : '') +
          ' loading="lazy" decoding="async" data-catalog-image>'
      : '';
    var add = o.addButton === false ? '' :
      '<button class="product-card__add" type="button" data-catalog-add="' + esc(product.id) + '" ' +
        'aria-label="' + esc(t('store.addToRequest', l) + ' — ' + name) + '">' +
        '<svg aria-hidden="true"><use href="#icon-plus"></use></svg>' +
      '</button>';

    return '' +
      '<article class="product-card" data-product-id="' + esc(product.id) + '">' +
        '<a class="product-card__media" href="' + esc(href) + '">' +
          art(product, { className: 'product-art--card' }) +
          img +
          '<span class="product-card__badge">' + badge(product, l) + '</span>' +
          '<span class="product-card__arrow" aria-hidden="true"><svg><use href="#icon-arrow"></use></svg></span>' +
        '</a>' +
        '<div class="product-card__body">' +
          '<p class="product-card__cat">' + esc(categoryOf(product, l)) + '</p>' +
          '<h3 class="product-card__title"><a href="' + esc(href) + '">' + esc(name) + '</a></h3>' +
          '<div class="product-card__foot">' +
            '<div class="product-card__price">' + price(product, { lang: l }) + '</div>' +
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
    imageUrl: imageUrl,
    firstImage: firstImage,
    filesOf: filesOf,
    sizeOf: sizeOf,
    hasImages: hasImages,
    setImageManifest: setImageManifest
  };
})();
