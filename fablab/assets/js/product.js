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
  var PLACEHOLDER = window.RAVAND_PLACEHOLDER;
  var DIMENSIONS = window.RAVAND_DIMENSIONS;

  var state = {
    product: null,
    products: [],
    qty: 1,
    woodBase: '',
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

  function descriptionOf(product, l) {
    if (product.description) {
      var text = product.description[l || lang()] || '';
      if (text) return text;
    }
    return summaryOf(product, l) || (product.description && product.description.fa) || '';
  }

  function specsOf(product) {
    var tech = product.technical || {};
    var rows = [];
    function add(labelKey, value) {
      var text = R.localizedField(value);
      if (text) rows.push({ label: t(labelKey), value: text });
    }
    var rawDimensions = tech.dimensions
      ? (tech.dimensions.fa || tech.dimensions.en || tech.dimensions.ar || '')
      : '';
    var dimensions = DIMENSIONS ? DIMENSIONS.format(rawDimensions, lang()) : R.localizedField(tech.dimensions);
    add('product.dimensions', dimensions);
    add('product.weight', tech.weight);
    add('product.material', tech.material);
    add('product.method', tech.productionMethod);
    add('product.use', tech.use);
    add('product.customization', tech.customization);
    (tech.specifications || []).forEach(function (spec) {
      var label = R.localizedField(spec.label);
      var value = R.localizedField(spec.value);
      if (label && value) rows.push({ label: label, value: value });
    });
    return rows;
  }

  function placeholder(className) {
    if (!PLACEHOLDER) return '';
    return PLACEHOLDER.markup({
      logo: CFG.base + 'assets/brand/ravand-logo.png',
      className: className,
      labelKey: 'brand.mark'
    });
  }

  function galleryFrames() {
    var product = state.product;
    var files = C.filesOf(product);
     /* Load the selected frame first; defer other large images to reduce mobile
       memory/network pressure, especially on iOS Safari. */
    if (!files.length) {
      return '<figure class="product-gallery__frame is-active" data-frame="0" data-empty>' +
        placeholder('ravand-placeholder--hero') +
        '<span class="sr-only">' + esc(t('product.imagePlaceholder')) + '</span>' +
      '</figure>';
    }
    return files.map(function (file, index) {
      var size = C.sizeOf(product, file);
      var sizeAttr = size ? ' width="' + size.width + '" height="' + size.height + '"' : '';
      return '' +
        '<figure class="product-gallery__frame' + (index === state.thumb ? ' is-active' : '') + '" data-frame="' + index + '">' +
          placeholder('ravand-placeholder--hero') +
          '<img class="zoom-image" src="' + esc(C.imageUrl(product, file)) + '" alt="' + esc(nameOf(product) + ' — ' + R.formatNumber(index + 1)) + '" ' + sizeAttr +
            ' loading="' + (index === state.thumb ? 'eager' : 'lazy') + '" decoding="async" fetchpriority="' + (index === state.thumb ? 'high' : 'auto') + '" data-catalog-image>' +
          '<span class="product-gallery__frame-no" dir="ltr">' + esc(String(index + 1).padStart(2, '0')) + '</span>' +
        '</figure>';
    }).join('');
  }

  function galleryThumbs() {
    var product = state.product;
    var files = C.filesOf(product);
    if (files.length < 2) return '';
    return files.map(function (file, index) {
      var size = C.sizeOf(product, file);
      var sizeAttr = size ? ' width="' + size.width + '" height="' + size.height + '"' : '';
      return '' +
        '<button class="product-gallery__thumb' + (index === state.thumb ? ' is-active' : '') + '" type="button" ' +
          'data-thumb="' + index + '" aria-pressed="' + (index === state.thumb ? 'true' : 'false') + '">' +
          '<span class="sr-only">' + esc(t('product.gallery')) + ' ' + esc(R.formatNumber(index + 1)) + '</span>' +
          placeholder('ravand-placeholder--thumb') +
          '<img src="' + esc(C.imageUrl(product, file)) + '" alt="" ' + sizeAttr + ' loading="lazy" decoding="async" data-catalog-image>' +
          '<span class="product-gallery__thumb-no" dir="ltr">' + esc(String(index + 1).padStart(2, '0')) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderGallery() {
    if (!state.product || !el.galleryMain) return;
    el.galleryMain.innerHTML = galleryFrames();
    if (el.galleryThumbs) {
      var thumbs = galleryThumbs();
      el.galleryThumbs.innerHTML = thumbs;
      el.galleryThumbs.hidden = !thumbs;
    }
    if (R.refreshImages) R.refreshImages();
    zoomReset();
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
    /* Changing the image always returns zoom to its initial state. */
    zoomReset();
  }

  /* ---------- mouse / touch zoom (product page only) ---------- */

  var zoom = {
    scale: 1,
    x: 0,
    y: 0,
    originX: 50,
    originY: 50,
    pointers: {},
    lastDistance: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    active: false
  };

  function activeImage() {
    return el.galleryMain ? $('[data-frame].is-active img.zoom-image', el.galleryMain) : null;
  }

  function updateZoomUI() {
    if (el.galleryMain) {
      el.galleryMain.classList.toggle('is-zoomable', zoom.scale === 1);
      el.galleryMain.classList.toggle('is-zoomed', zoom.scale > 1);
    }
    if (el.zoomValue) {
      var n = zoom.scale.toFixed(2).replace(/\.?0+$/, '');
      el.zoomValue.textContent = R.formatNumber(Number(n), lang()) + '×';
    }
    if (el.zoomIn) el.zoomIn.disabled = zoom.scale >= 4;
    if (el.zoomOut) el.zoomOut.disabled = zoom.scale <= 1;
  }

  function applyZoom(animate) {
    var img = activeImage();
    if (!img) { updateZoomUI(); return; }
    img.classList.toggle('is-animating', !!animate);
    img.style.transformOrigin = zoom.originX + '% ' + zoom.originY + '%';
    img.style.transform = 'translate(' + zoom.x.toFixed(2) + 'px,' + zoom.y.toFixed(2) + 'px) scale(' + zoom.scale.toFixed(3) + ')';
    updateZoomUI();
  }

  function setZoom(next, originX, originY, animate) {
    var scaled = Math.min(4, Math.max(1, next));
    if (scaled === zoom.scale && zoom.x === 0 && zoom.y === 0) { updateZoomUI(); return; }
    zoom.scale = scaled;
    if (typeof originX === 'number') zoom.originX = originX;
    if (typeof originY === 'number') zoom.originY = originY;
    if (zoom.scale === 1) { zoom.x = 0; zoom.y = 0; zoom.originX = 50; zoom.originY = 50; }
    applyZoom(animate);
  }

  function zoomReset() {
    zoom.scale = 1;
    zoom.x = 0;
    zoom.y = 0;
    zoom.originX = 50;
    zoom.originY = 50;
    zoom.dragging = false;
    zoom.pointers = {};
    if (el.galleryMain) el.galleryMain.classList.remove('is-dragging');
    applyZoom(false);
  }

  function pointOrigin(event) {
    if (!el.galleryMain) return [50, 50];
    var rect = el.galleryMain.getBoundingClientRect();
    return [
      Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
      Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100))
    ];
  }

  function bindZoom() {
    if (!el.galleryMain || el.galleryMain.getAttribute('data-zoom-bound')) return;
    el.galleryMain.setAttribute('data-zoom-bound', '1');
    zoomReset();

    el.galleryMain.addEventListener('wheel', function (event) {
      if (!activeImage()) return;
      var origin = pointOrigin(event);
      var step = event.deltaY < 0 ? 0.25 : -0.25;
      var next = Math.min(4, Math.max(1, zoom.scale + step));
      /* Let the page scroll normally unless a zoom step is actually possible. */
      if (next === zoom.scale) return;
      event.preventDefault();
      setZoom(next, origin[0], origin[1], false);
    }, { passive: false });

    el.galleryMain.addEventListener('pointerenter', function () { zoom.active = true; });
    el.galleryMain.addEventListener('pointerleave', function () {
      zoom.active = false;
      if (zoom.dragging) endDrag(null);
    });
    el.galleryMain.addEventListener('focusin', function () { zoom.active = true; });
    el.galleryMain.addEventListener('focusout', function () { zoom.active = false; });

    el.galleryMain.addEventListener('pointerdown', function (event) {
      if (!activeImage()) return;
      zoom.pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
      if (Object.keys(zoom.pointers).length === 2) {
        var pts = Object.keys(zoom.pointers).map(function (id) { return zoom.pointers[id]; });
        zoom.lastDistance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        return;
      }
      if (zoom.scale <= 1) return;
      zoom.dragging = true;
      zoom.lastX = event.clientX;
      zoom.lastY = event.clientY;
      el.galleryMain.classList.add('is-dragging');
      try { el.galleryMain.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    });

    el.galleryMain.addEventListener('pointermove', function (event) {
      if (!zoom.pointers[event.pointerId]) return;
      zoom.pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
      var ids = Object.keys(zoom.pointers);
      if (ids.length === 2) {
        var pts = ids.map(function (id) { return zoom.pointers[id]; });
        var distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
        setZoom(zoom.scale * (distance / zoom.lastDistance), 50, 50, false);
        zoom.lastDistance = distance;
        return;
      }
      if (!zoom.dragging) return;
      zoom.x += event.clientX - zoom.lastX;
      zoom.y += event.clientY - zoom.lastY;
      zoom.lastX = event.clientX;
      zoom.lastY = event.clientY;
      applyZoom(false);
    });

    function endDrag(event) {
      if (event) {
        delete zoom.pointers[event.pointerId];
        try { el.galleryMain.releasePointerCapture(event.pointerId); } catch (e) { /* ignore */ }
      }
      if (Object.keys(zoom.pointers).length < 2) zoom.lastDistance = 0;
      zoom.dragging = false;
      el.galleryMain.classList.remove('is-dragging');
    }
    el.galleryMain.addEventListener('pointerup', endDrag);
    el.galleryMain.addEventListener('pointercancel', endDrag);

    if (el.zoomIn) el.zoomIn.addEventListener('click', function () { setZoom(zoom.scale + 0.25, 50, 50, true); });
    if (el.zoomOut) el.zoomOut.addEventListener('click', function () { setZoom(zoom.scale - 0.25, 50, 50, true); });
    if (el.zoomResetBtn) el.zoomResetBtn.addEventListener('click', zoomReset);

    doc.addEventListener('keydown', function (event) {
      if (event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
      if (event.key === 'Escape' && zoom.scale > 1) { zoomReset(); return; }
      if (!zoom.active && zoom.scale === 1) return;
      if (event.key === '+' || event.key === '=') { event.preventDefault(); setZoom(zoom.scale + 0.25, 50, 50, true); }
      else if (event.key === '-' || event.key === '_') { event.preventDefault(); setZoom(zoom.scale - 0.25, 50, 50, true); }
      else if (event.key === '0') { event.preventDefault(); zoomReset(); }
    });
  }

  function inquiryMessage(product) {
    var message = t('product.quoteMessage')
      .replace('{name}', nameOf(product))
      .replace('{link}', CFG.productUrl(product.slug));
    if (product.woodBaseOptions && state.woodBase) {
      message += '\n' + t('product.woodBaseLabel') + ': ' + (state.woodBase === 'walnut' ? t('product.walnut') : t('product.russianPine'));
    }
    return message;
  }

  function updateInquiry() {
    if (!state.product) return;
    var message = inquiryMessage(state.product);
    $$('[data-product-inquiry]').forEach(function (link) {
      var platform = (CFG.orderPlatforms || []).filter(function (p) {
        return p.id === link.getAttribute('data-product-inquiry');
      })[0];
      if (!platform) return;
      link.setAttribute('href', platform.href(message));
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener');
    });
  }

  function renderPrice() {
    if (!el.price || !state.product) return;
    if (state.woodBase === 'walnut') {
      el.price.innerHTML = '<span class="price price--pending">' + esc(t('cart.pendingPrice')) + '</span>' +
        '<span class="price__note">' + esc(t('product.walnutPricePending')) + '</span>';
    } else {
      el.price.innerHTML = C.price(state.product, { withBadge: true });
    }
  }

  function renderSpecs() {
    if (!el.specs || !state.product) return;
    var rows = specsOf(state.product);
    if (!rows.length) {
      el.specs.hidden = true;
      if (el.specsList) el.specsList.innerHTML = '';
      return;
    }
    el.specs.hidden = false;
    if (el.specsList) {
      el.specsList.innerHTML = rows.map(function (row) {
        return '<div class="product-specs__row">' +
          '<dt>' + esc(row.label) + '</dt>' +
          '<dd>' + esc(row.value) + '</dd>' +
        '</div>';
      }).join('');
    }
  }

  function renderProduct() {
    var product = state.product;
    if (!product) return;

    if (el.cat) el.cat.textContent = categoryOf(product);
    if (el.name) el.name.textContent = nameOf(product);
    if (el.summary) el.summary.textContent = summaryOf(product);
    if (el.price) {
      renderPrice();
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
    if (el.storyText) el.storyText.textContent = descriptionOf(product);
    if (el.storyNote) {
      el.storyNote.textContent = lang() === 'en'
        ? 'For a quote, availability or a bulk request, use the WhatsApp button above.'
        : (lang() === 'ar'
          ? 'للاستفسار عن السعر أو التوفر أو طلب كمية، استخدم زر واتساب أعلاه.'
          : 'برای استعلام قیمت، موجودی یا سفارش تعدادی، از دکمهٔ واتساپ بالا استفاده کنید.');
    }
    if (el.add) el.add.setAttribute('data-product-add', product.id);
    if (el.woodBase) el.woodBase.value = state.woodBase;
    if (el.qtyValue) el.qtyValue.textContent = R.formatNumber(state.qty);

    renderSpecs();
    updateInquiry();
    renderGallery();

    try {
      var seo = product.seo || {};
      var seoTitle = R.localizedField(seo.title);
      var seoDesc = R.localizedField(seo.description) || descriptionOf(product);
      var canonical = $('link[rel="canonical"]');
      if (canonical) {
        var canonicalUrl = new URL(canonical.href);
        canonicalUrl.searchParams.delete('lang');
        if (lang() !== CFG.defaultLang) canonicalUrl.searchParams.set('lang', lang());
        canonical.href = canonicalUrl.href;
        var ogUrl = $('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute('content', canonicalUrl.href);
        var jsonLd = $('script[type="application/ld+json"]');
        if (jsonLd) {
          var structured = JSON.parse(jsonLd.textContent);
          var graph = structured['@graph'] || [];
          graph.forEach(function (node) {
            if (node['@type'] === 'Product') {
              node.name = nameOf(product);
              node.description = descriptionOf(product);
              node.category = categoryOf(product);
              node.url = canonicalUrl.href;
            } else if (node['@type'] === 'BreadcrumbList' && node.itemListElement) {
              node.itemListElement[0].name = t('brand.mark');
              node.itemListElement[1].name = t('product.storeCrumb');
              node.itemListElement[2].name = categoryOf(product);
              node.itemListElement[3].name = nameOf(product);
            }
          });
          jsonLd.textContent = JSON.stringify(structured).replace(/</g, '\\u003c');
        }
      }
      var cost = product.price && product.price.amount != null
        ? ' — ' + R.formatPrice(product.price.amount)
        : '';
      document.title = seoTitle || (nameOf(product) + cost + ' | ' + t('store.pageTitle'));
      var desc = $('meta[name="description"]');
      if (desc) desc.setAttribute('content', seoDesc);
      var ogTitle = $('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', seoTitle || (nameOf(product) + cost));
      var ogDesc = $('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', seoDesc);
      var twTitle = $('meta[name="twitter:title"]');
      if (twTitle) twTitle.setAttribute('content', seoTitle || nameOf(product));
      var twDesc = $('meta[name="twitter:description"]');
      if (twDesc) twDesc.setAttribute('content', seoDesc);
      var ogImage = C.firstImage(product);
      if (ogImage) {
        ['meta[property="og:image"]', 'meta[name="twitter:image"]'].forEach(function (selector) {
          var node = $(selector);
          if (node) node.setAttribute('content', ogImage);
        });
        var ogAlt = $('meta[property="og:image:alt"]');
        if (ogAlt) ogAlt.setAttribute('content', nameOf(product));
      }
    } catch (e) { /* ignore */ }
  }

  function renderRelated() {
    if (!el.related || !state.product) return;
    var current = state.product;
    var pool = state.products.filter(function (p) {
      var currentCategories = current.categoryKeys || [current.categoryKey];
      var productCategories = p.categoryKeys || [p.categoryKey];
      return p.id !== current.id && productCategories.some(function (key) { return currentCategories.indexOf(key) !== -1; });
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
    if (product.woodBaseOptions && !state.woodBase) {
      if (el.woodBase) el.woodBase.reportValidity();
      return;
    }
    var priced = product.price && product.price.amount != null;
    R.cart.add({
      id: product.id + (state.woodBase ? '::' + state.woodBase : ''),
      slug: product.slug,
      title: product.name,
      priceOriginal: product.price ? product.price.compareAt : null,
      priceFinal: priced && state.woodBase !== 'walnut' ? product.price.amount : null,
      pricingStatus: priced && state.woodBase !== 'walnut' ? 'confirmed' : 'pending',
      category: product.category,
      image: C.firstImage(product),
      qty: state.qty,
      woodBase: state.woodBase ? { key: state.woodBase, name: state.woodBase === 'walnut' ? { fa: 'چوب گردو', en: 'Walnut', ar: 'خشب الجوز' } : { fa: 'چوب روس', en: 'Russian pine', ar: 'الصنوبر الروسي' } } : null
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
      return Promise.all([
        data,
        fetch(CFG.files.imagesData + '?v=' + Date.now(), { cache: 'no-store' }).then(function (response) {
          return response.ok ? response.json() : null;
        }).catch(function () { return null; })
      ]);
    }).then(function (results) {
      var data = results[0];
      state.products = data.products || [];
      C.setImageManifest(results[1]);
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
    el.woodBase = $('[data-wood-base]');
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
    el.specs = $('[data-product-specs]');
    el.specsList = $('[data-product-specs-list]');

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

    if (el.woodBase) {
      el.woodBase.addEventListener('change', function () {
        state.woodBase = el.woodBase.value;
        renderPrice();
        updateInquiry();
      });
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
      if (product.woodBaseOptions && product.woodBaseOptions.length) {
        window.location.href = CFG.productUrl(product.slug);
        return;
      }
        var priced = product.price && product.price.amount != null;
        R.cart.add({
          id: product.id,
          slug: product.slug,
          title: product.name,
          priceOriginal: product.price ? product.price.compareAt : null,
          priceFinal: priced ? product.price.amount : null,
          pricingStatus: priced ? 'confirmed' : 'pending',
          category: product.category,
          image: C.firstImage(product)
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
