/* ==========================================================================
   RAVAND FabLab — landing page media and product rail
   - Loads assets/data/site-media.json and applies the approved hero image or
     the AI introduction clip inside the existing circular frame. The clip is
     only requested near the viewport; without an approved file the designed
     placeholder stays in place.
   - Builds a random, image-only product rail. Rail images are released from
     data-src when the rail approaches the viewport: native lazy loading is
     unreliable inside a continuously translated track, and its off-screen
     duplicate group never loaded, leaving empty frames during the loop.
     Slow auto motion, hover/focus pause, touch and mouse drag, previous/next
     controls, RTL/LTR aware and reduced-motion friendly.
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
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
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
  var heroVideo = null;
  var videoSources = [];
  var videoConfigured = false;
  var videoLoading = false;
  var videoObserver = null;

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
    heroFrame.classList.remove('has-image', 'has-video');
    heroFrame.classList.add('hero__frame--pending');
    if (heroImage) heroImage.hidden = true;
    if (heroPlaceholder) heroPlaceholder.hidden = false;
  }

  function applyHero(media) {
    if (!heroFrame || !heroImage || videoConfigured) return;
    applyCaption(media);
    var image = media && media.heroImage ? resolveAsset(media.heroImage) : '';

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

  function tryPlay() {
    if (!heroVideo || reduceMotion || doc.hidden || !heroFrame.classList.contains('has-video')) return;
    var promise = heroVideo.play();
    if (promise && promise.catch) promise.catch(function () { /* poster stays visible */ });
  }

  function onVideoMetadata() {
    if (!heroVideo || !videoConfigured) return;
    if (!heroVideo.videoWidth || !heroVideo.videoHeight) {
      console.warn('RAVAND hero video: no usable video dimensions');
      onVideoError();
    }
  }

  function onVideoReady() {
    if (!videoConfigured || !heroFrame || !heroVideo) return;
    if (!heroVideo.videoWidth || !heroVideo.videoHeight) {
      onVideoError();
      return;
    }
    heroFrame.classList.add('has-video');
    heroFrame.classList.remove('hero__frame--pending', 'has-image');
    if (heroImage) heroImage.hidden = true;
    if (heroPlaceholder) heroPlaceholder.hidden = true;
    /* Silence and inline playback are set in markup and enforced here so
       Safari/iOS cannot fall back to a fullscreen or audible player. */
    heroVideo.muted = true;
    heroVideo.defaultMuted = true;
    heroVideo.playsInline = true;
    heroVideo.loop = true;
    heroVideo.removeAttribute('controls');
    tryPlay();
  }

  function onVideoError(event) {
    if (event && event.target && event.target.tagName === 'SOURCE') {
      /* A single failed <source> is normal until the next one is tried. */
      return;
    }
    if (!videoConfigured) return;
    console.warn('RAVAND hero video failed to load; showing the branded fallback');
    videoConfigured = false;
    if (heroVideo) heroVideo.pause();
    if (videoObserver) { videoObserver.disconnect(); videoObserver = null; }
    showPlaceholder();
    applyHero(siteMedia);
  }

  function loadVideo() {
    if (videoLoading || !heroVideo) return;
    videoLoading = true;
    if (videoObserver) { videoObserver.disconnect(); videoObserver = null; }
    var found = false;
    videoSources.forEach(function (source) {
      var url = source.getAttribute('data-src');
      if (!url) return;
      source.src = url;
      source.removeAttribute('data-src');
      found = true;
    });
    if (found) heroVideo.load();
    else onVideoError();
  }

  function initHeroVideo(media) {
    if (!heroFrame || !heroVideo || !videoSources.length) return;
    var mp4 = media && media.heroVideo ? resolveAsset(media.heroVideo) : '';
    var webm = media && media.heroVideoWebm ? resolveAsset(media.heroVideoWebm) : '';
    if (!mp4 && !webm) return;
    /* Reduced motion: never request the clip; keep the static branded frame. */
    if (reduceMotion) return;

    videoConfigured = true;
    heroVideo.poster = media && media.heroVideoPoster ? resolveAsset(media.heroVideoPoster) : '';
    heroVideo.muted = true;
    heroVideo.defaultMuted = true;
    heroVideo.playsInline = true;
    heroVideo.loop = true;
    heroVideo.removeAttribute('controls');
    if (media && media.heroVideoAlt) {
      var alt = localized(media.heroVideoAlt, '');
      if (alt) heroVideo.setAttribute('aria-label', alt);
    }
    videoSources.forEach(function (source) {
      var url = source.getAttribute('data-hero-video-source') === 'webm' ? webm : mp4;
      if (url) source.setAttribute('data-src', url);
      else source.removeAttribute('data-src');
    });

    heroVideo.addEventListener('loadedmetadata', onVideoMetadata);
    heroVideo.addEventListener('loadeddata', onVideoReady);
    heroVideo.addEventListener('error', onVideoError);
    videoSources.forEach(function (source) {
      source.addEventListener('error', onVideoError);
    });

    if ('IntersectionObserver' in window) {
      videoObserver = new IntersectionObserver(function (entries) {
        var visible = entries.some(function (entry) { return entry.isIntersecting; });
        if (visible) loadVideo();
      }, { rootMargin: '300px 0px' });
      videoObserver.observe(heroFrame);
    } else {
      loadVideo();
    }
  }

  function initHero() {
    heroFrame = $('[data-hero-frame]');
    heroImage = $('[data-hero-image]');
    heroPlaceholder = $('[data-hero-placeholder]');
    heroCaption = $('[data-hero-caption]');
    heroVideo = $('[data-hero-video]');
    videoSources = $$('[data-hero-video-source]', heroFrame || doc);
    if (!heroFrame) return;
    showPlaceholder();

    fetchJSON(CFG.files.siteMedia).then(function (media) {
      siteMedia = media;
      applyCaption(media);
      applySocialImage(media);
      initHeroVideo(media);
      applyHero(media);
    }).catch(function () {
      applyHero(null);
    });

    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) { if (heroVideo) heroVideo.pause(); }
      else tryPlay();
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

  var imageObserver = null;
  var imagesActivated = false;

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
          '<span class="rail-card__media" data-fallback="' + esc(name) + '">' +
            '<img data-src="' + esc(image) + '" alt="' + esc(name) + '"' +
              (size ? ' width="' + size.width + '" height="' + size.height + '"' : '') +
              ' decoding="async" data-catalog-image data-rail-image data-product-slug="' + esc(product.slug) + '">' +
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
    return '<ul class="product-rail__group"' + (clone ? ' aria-hidden="true" inert' : '') + '>' +
      products.map(function (product) { return cardMarkup(product, manifest, clone); }).join('') +
      '</ul>';
  }

  function loadRailImages() {
    imagesActivated = true;
    if (imageObserver) { imageObserver.disconnect(); imageObserver = null; }
    $$('img[data-rail-image]', rail.track).forEach(function (img) {
      if (img.getAttribute('data-loaded')) return;
      img.setAttribute('data-loaded', '1');
      img.addEventListener('error', function () {
        var wrap = img.closest('.rail-card__media');
        if (wrap) wrap.setAttribute('data-image-missing', '');
        img.hidden = true;
      });
      var src = img.getAttribute('data-src');
      if (src) img.src = src;
      img.removeAttribute('data-src');
    });
    if (R.refreshImages) R.refreshImages();
  }

  function armRailImages() {
    if (imagesActivated || !('IntersectionObserver' in window)) {
      loadRailImages();
      return;
    }
    if (imageObserver) imageObserver.disconnect();
    imageObserver = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) loadRailImages();
    }, { rootMargin: '700px 0px' });
    imageObserver.observe(rail.root);
  }

  function measure() {
    var groups = $$('.product-rail__group', rail.track);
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
    armRailImages();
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
