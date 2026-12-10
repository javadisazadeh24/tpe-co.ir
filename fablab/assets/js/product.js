/* ==========================================================================
   RAVAND FabLab — product page
   Reads the slug from <body data-product-slug>, loads products.json and
   renders the gallery, price, request controls, language variants and
   related products. The generated page already contains the Persian
   content, so the page is readable before this script runs.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAVAND_CONFIG;
  var R = window.RAVAND;
  var C = window.RAVAND_CATALOG;

  var state = {
    product: null,
    products: [],
    qty: 1,
    thumb: 0,
    ready: false
  };

  var el = {};

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function t(key) { return R.t(key); }
  function lang() { return R.lang || CFG.defaultLang; }
  function esc(value) { return R.escapeHtml(value); }

  function nameOf(product, l) {
    return product.name[l || lang()] || product.name.fa || '';
  }

  function categoryOf(product, l) {
    return product.category[l || lang()] || product.category.fa || '';
  }

  function summaryOf(product, l) {
    if (product.summary) return product.summary[l || lang()] || product.summary.fa || '';
    return '';
  }

  function galleryFrames() {
    var product = state.product;
    var files = product.images && product.images.length ? product.images : ['1.png'];
    return files.map(function (file, index) {
      return '' +
        '<figure class="product-gallery__frame' + (index === state.thumb ? ' is-active' : '') + '" data-frame="' + index + '">' +
          C.art(product, { className: 'product-art--hero' }) +
          '<img src="' + esc(C.imageUrl(product, file)) + '" alt="' + esc(nameOf(product) + ' — ' + R.formatNumber(index + 1)) + '" ' +
            'loading="' + (index === 0 ? 'eager' : 'lazy') + '" decoding="async" data-catalog-image>' +
          '<span class="product-gallery__frame-no" dir="ltr">' + esc(String(index + 1).padStart(2, '0')) + '</span>' +
        '</figure>';
    }).join('');
  }

  function galleryThumbs() {
    var product = state.product;
    var files = product.images && product.images.length ? product.images : ['1.png'];
    return files.map(function (file, index) {
      return '' +
        '<button class="product-gallery__thumb' + (index === state.thumb ? ' is-active' : '') + '" type="button" ' +
          'data-thumb="' + index + '" aria-pressed="' + (index === state.thumb ? 'true' : 'false') + '">' +
          '<span class="sr-only">' + esc(t('product.gallery')) + ' </span>' +
          C.art(product, { className: 'product-art--thumb' }) +
          '<img src="' + esc(C.imageUrl(product, file)) + '" alt="" loading="lazy" data-catalog-image>' +
          '<span class="product-gallery__thumb-no" dir="ltr">' + esc(String(index + 1).padStart(2, '0')) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderGallery() {
    if (!state.product || !el.galleryMain) return;
    el.galleryMain.innerHTML = galleryFrames();
    if (el.galleryThumbs) el.galleryThumbs.innerHTML = galleryThumbs();
    if (R.refreshImages) R.refreshImages();
  }

  function setThumb(index) {
    var frames = $$('[data-frame]', el.galleryMain);
    var thumbs = $$('[data-thumb]', el.galleryThumbs);
    if (!frames[index]) return;
    state.thumb = index;
    frames.forEach(function (frame, i) { frame.classList.toggle('is-active', i === index); });
    thumbs.forEach(function (thumb, i) {
      var active = i === index;
      thumb.classList.toggle('is-active', active);
      thumb.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function inquiryMessage(product) {
    return t('product.quoteWhatsApp').replace('{name}', nameOf(product));
  }

  function updateInquiry() {
    if (!el.inquiry || !state.product) return;
    el.inquiry.setAttribute('href', CFG.contact.whatsapp + '?text=' + encodeURIComponent(inquiryMessage(state.product)));
  }

  function renderProduct() {
    var product = state.product;
    if (!product) return;

    if (el.cat) el.cat.textContent = categoryOf(product);
    if (el.name) el.name.textContent = nameOf(product);
    if (el.summary) el.summary.textContent = summaryOf(product);
    if (el.price) {
      el.price.innerHTML = C.price(product, { withBadge: true });
      if (R.refreshImages) R.refreshImages();
    }
    if (el.availability) el.availability.textContent = t('store.madeToOrder');
    if (el.category) el.category.textContent = categoryOf(product);
    if (el.sku) el.sku.textContent = product.id;
    if (el.breadcrumbCat) {
      el.breadcrumbCat.textContent = categoryOf(product);
      el.breadcrumbCat.setAttribute('href', CFG.paths.store + '?cat=' + encodeURIComponent(product.categoryKey));
    }
    if (el.breadcrumbName) el.breadcrumbName.textContent = nameOf(product);
    if (el.storyTitle) el.storyTitle.textContent = t('product.story');
    if (el.storyText) el.storyText.textContent = summaryOf(product);
    if (el.storyNote) {
      el.storyNote.textContent = lang() === 'en'
        ? 'For a quote, availability or a bulk request, use the WhatsApp button above.'
        : (lang() === 'ar'
          ? 'للاستفسار عن السعر أو التوفر أو طلب كمية، استخدم زر واتساب أعلاه.'
          : 'برای استعلام قیمت، موجودی یا سفارش تعدادی، از دکمهٔ واتساپ بالا استفاده کنید.');
    }
    if (el.add) el.add.setAttribute('data-product-add', product.id);
    if (el.qtyValue) el.qtyValue.textContent = R.formatNumber(state.qty);

    updateInquiry();
    renderGallery();

    try {
      var cost = product.price && product.price.amount != null
        ? ' — ' + R.formatPrice(product.price.amount)
        : '';
      document.title = nameOf(product) + cost + ' | ' + t('store.pageTitle');
      var desc = $('meta[name="description"]');
      if (desc) desc.setAttribute('content', summaryOf(product));
      var ogTitle = $('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', nameOf(product) + cost);
      var ogDesc = $('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', summaryOf(product));
      var twTitle = $('meta[name="twitter:title"]');
      if (twTitle) twTitle.setAttribute('content', nameOf(product));
      var twDesc = $('meta[name="twitter:description"]');
      if (twDesc) twDesc.setAttribute('content', summaryOf(product));
    } catch (e) { /* ignore */ }
  }

  function renderRelated() {
    if (!el.related || !state.product) return;
    var current = state.product;
    var pool = state.products.filter(function (p) {
      return p.id !== current.id && p.categoryKey === current.categoryKey;
    });
    if (pool.length < 4) {
      state.products.forEach(function (p) {
        if (pool.length >= 4) return;
        if (p.id !== current.id && pool.indexOf(p) === -1) pool.push(p);
      });
    }
    pool = pool.slice(0, 4);
    el.related.innerHTML = pool.map(function (product) {
      return C.card(product);
    }).join('');
    if (R.refreshImages) R.refreshImages();
  }

  function addToRequest() {
    var product = state.product;
    if (!product) return;
    var priced = product.price && product.price.amount != null;
    R.cart.add({
      id: product.id,
      slug: product.slug,
      title: product.name,
      priceOriginal: product.price ? product.price.compareAt : null,
      priceFinal: priced ? product.price.amount : null,
      pricingStatus: priced ? 'confirmed' : 'pending',
      category: product.category,
      image: product.images && product.images.length ? C.imageUrl(product, product.images[0]) : '',
      qty: state.qty
    });
  }

  function showMissing() {
    if (el.loading) el.loading.hidden = true;
    if (el.page) el.page.hidden = true;
    if (el.missing) el.missing.hidden = false;
  }

  function load() {
    var slug = document.body.getAttribute('data-product-slug');
    if (!slug) { showMissing(); return; }
    if (!window.fetch) { showMissing(); return; }

    fetch(CFG.files.productsData).then(function (response) {
      if (!response.ok) throw new Error('products');
      return response.json();
    }).then(function (data) {
      state.products = data.products || [];
      state.product = state.products.filter(function (p) { return p.slug === slug; })[0] || null;
      if (!state.product) { showMissing(); return; }
      state.ready = true;
      if (el.loading) el.loading.hidden = true;
      if (el.page) el.page.hidden = false;
      renderProduct();
      renderRelated();
    }).catch(function () {
      showMissing();
    });
  }

  function bind() {
    el.page = $('[data-product-page]');
    el.loading = $('[data-product-loading]');
    el.missing = $('[data-product-missing]');
    el.cat = $('[data-product-cat]');
    el.name = $('[data-product-name]');
    el.summary = $('[data-product-summary]');
    el.price = $('[data-product-price]');
    el.availability = $('[data-product-availability]');
    el.category = $('[data-product-category]');
    el.sku = $('[data-product-sku]');
    el.breadcrumbCat = $('[data-product-breadcrumb-cat]');
    el.breadcrumbName = $('[data-product-breadcrumb-name]');
    el.storyTitle = $('[data-product-story-title]');
    el.storyText = $('[data-product-story-text]');
    el.storyNote = $('[data-product-story-note]');
    el.galleryMain = $('[data-gallery-main]');
    el.galleryThumbs = $('[data-gallery-thumbs]');
    el.related = $('[data-product-related]');
    el.add = $('[data-product-add]');
    el.qtyValue = $('[data-product-qty]');
    el.inquiry = $('[data-product-inquiry]');

    if (el.galleryThumbs) {
      el.galleryThumbs.addEventListener('click', function (e) {
        var thumb = e.target.closest('[data-thumb]');
        if (thumb) setThumb(parseInt(thumb.getAttribute('data-thumb'), 10));
      });
    }

    $$('[data-product-qty-dec]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.qty = Math.max(1, state.qty - 1);
        if (el.qtyValue) el.qtyValue.textContent = R.formatNumber(state.qty);
      });
    });

    $$('[data-product-qty-inc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.qty = Math.min(99, state.qty + 1);
        if (el.qtyValue) el.qtyValue.textContent = R.formatNumber(state.qty);
      });
    });

    if (el.add) {
      el.add.addEventListener('click', function () { addToRequest(); });
    }

    if (el.related) {
      el.related.addEventListener('click', function (e) {
        var add = e.target.closest('[data-catalog-add]');
        if (!add) return;
        e.preventDefault();
        var product = state.products.filter(function (p) {
          return p.id === add.getAttribute('data-catalog-add');
        })[0];
        if (!product) return;
        var priced = product.price && product.price.amount != null;
        R.cart.add({
          id: product.id,
          slug: product.slug,
          title: product.name,
          priceOriginal: product.price ? product.price.compareAt : null,
          priceFinal: priced ? product.price.amount : null,
          pricingStatus: priced ? 'confirmed' : 'pending',
          category: product.category,
          image: product.images && product.images.length ? C.imageUrl(product, product.images[0]) : ''
        });
      });
    }

    document.addEventListener('ravand:langchange', function () {
      if (state.product) {
        renderProduct();
        renderRelated();
      }
    });
  }

  function init() {
    bind();
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
