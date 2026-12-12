/* ==========================================================================
   RAVAND FabLab — landing page media and product rail
   - Loads assets/data/site-media.json and applies the approved hero image,
     or keeps the designed placeholder when no image has been chosen yet.
   - Builds a random, image-only product rail: slow auto motion, hover/focus
     pause, touch and mouse drag, previous/next controls, RTL/LTR aware and
     reduced-motion friendly.
   Depends on config.js, i18n.js, app.js and catalog.js.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAVAND_CONFIG;
  var R = window.RAVAND;
  var C = window.RAVAND_CATALOG;
  var doc = document;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function lang() { return R.lang || CFG.defaultLang; }
  function esc(value) { return R.escapeHtml(value); }

  function fetchJSON(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (response) {
      if (!response.ok) throw new Error(url);
      return response.json();
    });
  }

  function resolveAsset(path) {
    if (!path) return '';
    if (/^(https?:)?\/\//.test(path) || path.charAt(0) === '/') return path;
    return CFG.base + String(path).replace(/^\.?\//, '');
  }

  /* ---------- hero media ---------- */

  var siteMedia = null;
  var heroFrame = null;
  var heroImage = null;
  var heroPlaceholder = null;
  var heroCaption = null;

  function localized(value, fallback) {
    if (!value || typeof value !== 'object') return fallback || '';
    return value[lang()] || value.fa || value.en || fallback || '';
  }

  function applyCaption(media) {
    if (!heroCaption) return;
    var caption = media ? localized(media.heroCaption, '') : '';
    if (caption) {
      heroCaption.textContent = caption;
      heroCaption.removeAttribute('data-i18n');
    } else {
      heroCaption.setAttribute('data-i18n', 'hero.imageCaption');
      heroCaption.textContent = R.t('hero.imageCaption', lang());
    }
  }

  function showPlaceholder() {
    if (!heroFrame) return;
    heroFrame.classList.remove('has-image');
    heroFrame.classList.add('hero__frame--pending');
    if (heroImage) heroImage.hidden = true;
    if (heroPlaceholder) heroPlaceholder.hidden = false;
  }

  function applyHero(media) {
    if (!heroFrame || !heroImage) return;
    var image = media && media.heroImage ? resolveAsset(media.heroImage) : '';
    applyCaption(media);

    if (!image) {
      showPlaceholder();
      return;
    }

    var alt = localized(media.heroAlt, R.t('hero.imageCaption', lang()));
    heroImage.onerror = showPlaceholder;
    heroImage.alt = alt;
    heroImage.style.objectPosition = media.heroObjectPosition || '50% 45%';
    if (media.heroWidth && media.heroHeight) {
      heroImage.width = media.heroWidth;
      heroImage.height = media.heroHeight;
    }
    heroImage.src = image;
    heroImage.hidden = false;
    heroFrame.classList.remove('hero__frame--pending');
    heroFrame.classList.add('has-image');
    if (heroPlaceholder) heroPlaceholder.hidden = true;
  }

  function applySocialImage(media) {
    var image = media && media.ogImage ? resolveAsset(media.ogImage) : '';
    if (!image) return;
    var alt = localized(media.ogAlt, '');
    [
      ['meta[property="og:image"]', true],
      ['meta[name="twitter:image"]', false]
    ].forEach(function (pair) {
      var node = $(pair[0]);
      if (node) node.setAttribute('content', image);
      if (pair[1]) {
        var altNode = $('meta[property="og:image:alt"]');
        if (altNode && alt) altNode.setAttribute('content', alt);
      }
    });
  }

  function initHero() {
    heroFrame = $('[data-hero-frame]');
    heroImage = $('[data-hero-image]');
    heroPlaceholder = $('[data-hero-placeholder]');
    heroCaption = $('[data-hero-caption]');
    if (!heroFrame) return;
    showPlaceholder();

    fetchJSON(CFG.files.siteMedia).then(function (media) {
      siteMedia = media;
      applyHero(media);
      applySocialImage(media);
    }).catch(function () {
      applyHero(null);
    });
  }

  /* ---------- product rail ---------- */

  var rail = {
    root: null,
    viewport: null,
    track: null,
    prev: null,
    next: null,
    status: null,
    products: [],
    manifest: {},
    offset: 0,
    setWidth: 0,
    step: 0,
    speed: 13,
    hovered: false,
    focused: false,
    dragging: false,
    drag: null,
    suppressClick: false,
    manualUntil: 0,
    anim: null,
    last: 0,
    raf: 0
  };

  function shuffle(list) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  function validProducts(products, manifest) {
    var map = manifest && manifest.products ? manifest.products : {};
    return products.filter(function (product) {
      var entry = map[product.slug];
      return entry && entry.files && entry.files.length;
    });
  }

  function cardMarkup(product, manifest, clone) {
    var entry = manifest.products[product.slug];
    var file = entry.files[0];
    var size = entry.sizes && entry.sizes[file] ? entry.sizes[file] : null;
    var name = C.nameOf(product);
    var image = C.imageUrl(product, file);
    return '' +
      '<li class="product-rail__item">' +
        '<a class="rail-card" href="' + esc(R.productUrl(product.slug)) + '"' +
          (clone ? ' tabindex="-1"' : '') + '>' +
          '<span class="rail-card__media">' +
            '<img src="' + esc(image) + '" alt="' + esc(name) + '"' +
              (size ? ' width="' + size.width + '" height="' + size.height + '"' : '') +
              ' loading="lazy" decoding="async" data-catalog-image>' +
            '<span class="rail-card__badge">' + C.badge(product) + '</span>' +
          '</span>' +
          '<span class="rail-card__body">' +
            '<span class="rail-card__cat">' + esc(C.categoryOf(product)) + '</span>' +
            '<span class="rail-card__title">' + esc(name) + '</span>' +
            '<span class="rail-card__foot">' +
              '<span class="rail-card__price">' + C.price(product) + '</span>' +
              '<span class="rail-card__arrow" aria-hidden="true"><svg><use href="#icon-arrow"></use></svg></span>' +
            '</span>' +
          '</span>' +
        '</a>' +
      '</li>';
  }

  function groupMarkup(products, manifest, clone) {
    return '<ul class="product-rail__group"' + (clone ? ' aria-hidden="true"' : '') + '>' +
      products.map(function (product) { return cardMarkup(product, manifest, clone); }).join('') +
      '</ul>';
  }

  function measure() {
    var groups = rail.track.querySelectorAll('.product-rail__group');
    if (groups.length < 2) return;
    var first = groups[0].getBoundingClientRect();
    var second = groups[1].getBoundingClientRect();
    rail.setWidth = Math.abs(second.left - first.left) || (rail.track.scrollWidth / 2);
    var items = groups[0].children;
    if (items.length > 1) {
      rail.step = Math.abs(items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().left);
    } else if (items.length) {
      rail.step = items[0].getBoundingClientRect().width;
    }
    if (!rail.step) rail.step = Math.max(240, rail.viewport.clientWidth * 0.6);
  }

  function wrap() {
    if (!rail.setWidth) return;
    while (rail.offset >= rail.setWidth) rail.offset -= rail.setWidth;
    while (rail.offset < 0) rail.offset += rail.setWidth;
  }

  function applyOffset() {
    if (!rail.track) return;
    var direction = window.getComputedStyle(rail.track).direction === 'rtl' ? -1 : 1;
    rail.track.style.transform = 'translate3d(' + (-direction * rail.offset).toFixed(2) + 'px,0,0)';
  }

  function paused(now) {
    return reduceMotion || rail.hovered || rail.focused || rail.dragging ||
      doc.hidden || now < rail.manualUntil;
  }

  function tick(now) {
    rail.raf = window.requestAnimationFrame(tick);
    if (!rail.last) rail.last = now;
    var dt = Math.min(64, now - rail.last);
    rail.last = now;

    if (rail.anim) {
      var progress = Math.min(1, (now - rail.anim.start) / rail.anim.duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      rail.offset = rail.anim.from + (rail.anim.to - rail.anim.from) * eased;
      if (progress >= 1) {
        rail.anim = null;
        wrap();
      }
      applyOffset();
      return;
    }

    if (!paused(now) && rail.setWidth > 0) {
      rail.offset += rail.speed * dt / 1000;
      wrap();
      applyOffset();
    }
  }

  function move(steps) {
    if (!rail.setWidth) return;
    var delta = steps * rail.step;
    if (delta < 0 && rail.offset + delta < 0) rail.offset += rail.setWidth;
    rail.anim = {
      from: rail.offset,
      to: rail.offset + delta,
      start: window.performance.now(),
      duration: reduceMotion ? 1 : 520
    };
    rail.manualUntil = window.performance.now() + 2600;
  }

  function bindRail() {
    rail.viewport.addEventListener('pointerenter', function () { rail.hovered = true; });
    rail.viewport.addEventListener('pointerleave', function () { rail.hovered = false; });
    rail.root.addEventListener('focusin', function () { rail.focused = true; });
    rail.root.addEventListener('focusout', function (event) {
      if (!rail.root.contains(event.relatedTarget)) rail.focused = false;
    });

    function finishDrag(event) {
      if (!rail.drag || event.pointerId !== rail.drag.id) return;
      rail.suppressClick = rail.drag.moved;
      rail.dragging = false;
      rail.drag = null;
      rail.viewport.classList.remove('is-dragging');
      rail.manualUntil = window.performance.now() + 2600;
      try { rail.viewport.releasePointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    }

    rail.viewport.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      rail.drag = { id: event.pointerId, x: event.clientX, offset: rail.offset, moved: false };
      rail.dragging = true;
      rail.anim = null;
      rail.viewport.classList.add('is-dragging');
      try { rail.viewport.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    });

    rail.viewport.addEventListener('pointermove', function (event) {
      if (!rail.drag || event.pointerId !== rail.drag.id) return;
      var dx = event.clientX - rail.drag.x;
      if (Math.abs(dx) > 4) rail.drag.moved = true;
      var direction = window.getComputedStyle(rail.track).direction === 'rtl' ? -1 : 1;
      rail.offset = rail.drag.offset - direction * dx;
      wrap();
      applyOffset();
    });

    rail.viewport.addEventListener('pointerup', finishDrag);
    rail.viewport.addEventListener('pointercancel', finishDrag);
    rail.viewport.addEventListener('click', function (event) {
      if (!rail.suppressClick) return;
      rail.suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    rail.prev.addEventListener('click', function () { move(-1); });
    rail.next.addEventListener('click', function () { move(1); });

    window.addEventListener('resize', function () {
      measure();
      wrap();
      applyOffset();
    }, { passive: true });

    doc.addEventListener('visibilitychange', function () { rail.last = 0; });
  }

  function renderRail() {
    if (!rail.track || !rail.products.length) return;
    var html = groupMarkup(rail.products, rail.manifest, false) +
      groupMarkup(rail.products, rail.manifest, true);
    rail.track.innerHTML = html;
    if (R.refreshImages) R.refreshImages();
    rail.offset = 0;
    rail.anim = null;
    window.requestAnimationFrame(function () {
      measure();
      applyOffset();
    });
  }

  function initRail() {
    rail.root = $('[data-product-rail]');
    if (!rail.root) return;
    rail.viewport = $('[data-rail-viewport]', rail.root);
    rail.track = $('[data-rail-track]', rail.root);
    rail.prev = $('[data-rail-prev]', rail.root);
    rail.next = $('[data-rail-next]', rail.root);
    rail.status = $('[data-rail-status]', rail.root);

    Promise.all([
      fetchJSON(CFG.files.productsData),
      fetchJSON(CFG.files.imagesData)
    ]).then(function (data) {
      var products = data[0].products || [];
      var manifest = data[1] || { products: {} };
      C.setImageManifest(manifest);
      var valid = validProducts(products, manifest);
      if (!valid.length) {
        rail.root.classList.add('is-empty');
        if (rail.status) rail.status.textContent = R.t('store.marqueeEmpty');
        return;
      }
      rail.manifest = manifest;
      rail.products = shuffle(valid).slice(0, 5);
      renderRail();
      bindRail();
      rail.last = 0;
      rail.raf = window.requestAnimationFrame(tick);
    }).catch(function () {
      rail.root.classList.add('is-empty');
      if (rail.status) rail.status.textContent = R.t('store.marqueeEmpty');
    });
  }

  function init() {
    initHero();
    initRail();
    doc.addEventListener('ravand:langchange', function () {
      applyHero(siteMedia);
      if (rail.products.length) renderRail();
    });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
