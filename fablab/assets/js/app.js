/* ==========================================================================
   RAVAND FabLab — shared interface behaviour
   No framework, no dependencies. Language, navigation, cart, motion.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAVAND_CONFIG;
  var I18N = window.RAVAND_I18N;
  var doc = document;
  var root = doc.documentElement;

  var currentLang = CFG.defaultLang;
  var cart = [];
  var toastTimer = null;
  var lastFocus = null;
  var menuOpen = false;
  var cartOpen = false;
  var selectedPlatform = CFG.defaultOrderPlatform;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small utilities ---------- */

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  function t(key, lang) {
    var l = lang || currentLang;
    return (I18N[l] && I18N[l][key]) || (I18N[CFG.defaultLang] && I18N[CFG.defaultLang][key]) || key;
  }

  function hasTranslation(key, lang) {
    var l = lang || currentLang;
    return !!((I18N[l] && Object.prototype.hasOwnProperty.call(I18N[l], key)) ||
      (I18N[CFG.defaultLang] && Object.prototype.hasOwnProperty.call(I18N[CFG.defaultLang], key)));
  }

  function locale(lang) { return CFG.locale[lang || currentLang] || 'en-US'; }

  function formatNumber(value, lang) {
    if (value === null || value === undefined || isNaN(value)) return '';
    try {
      return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: 0 }).format(value);
    } catch (e) {
      return String(value);
    }
  }

  function formatPrice(value, lang) {
    if (value === null || value === undefined || value === '') return t('common.pending', lang);
    return formatNumber(value, lang) + ' ' + t('common.currency', lang);
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function trimSlash(url) { return String(url || '').replace(/\/+$/, ''); }

  function localizedTitle(item) {
    if (!item || !item.title) return '';
    if (typeof item.title === 'string') return item.title;
    return item.title[currentLang] || item.title.fa || item.title.en || '';
  }

  function localizedField(value) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    return value[currentLang] || value.fa || value.en || '';
  }

  /* ---------- language ---------- */

  function storedLang() {
    try { return localStorage.getItem(CFG.storage.lang); } catch (e) { return null; }
  }

  function urlLang() {
    try { return new URLSearchParams(window.location.search).get('lang'); } catch (e) { return null; }
  }

  function resolveLang() {
    var pathname = window.location && window.location.pathname || '';
    var storeRoute = pathname.match(/\/store\/(en|ar)(?:\/|$)/);
    if (storeRoute) return storeRoute[1];
    if (/\/store\//.test(pathname)) return 'fa';
    var q = urlLang();
    if (q && CFG.langs.indexOf(q) !== -1) return q;
    var s = storedLang();
    if (s && CFG.langs.indexOf(s) !== -1) return s;
    return CFG.defaultLang;
  }

  function updateMeta(lang) {
    if (!doc.body || !doc.body.hasAttribute('data-dynamic-meta')) return;
    doc.title = t('meta.title', lang);
    var desc = $('meta[name="description"]');
    if (desc) desc.setAttribute('content', t('meta.description', lang));
    var ogTitle = $('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', t('meta.title', lang));
    var ogDesc = $('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', t('meta.description', lang));
    var ogLocale = $('meta[property="og:locale"]');
    if (ogLocale) ogLocale.setAttribute('content', lang === 'fa' ? 'fa_IR' : (lang === 'ar' ? 'ar_SA' : 'en_US'));
    var canonical = $('link[rel="canonical"]');
    if (canonical) {
      try {
        var localizedUrl = new URL(canonical.href);
        localizedUrl.searchParams.delete('lang');
        if (lang !== CFG.defaultLang) localizedUrl.searchParams.set('lang', lang);
        canonical.href = localizedUrl.href;
        var ogUrl = $('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute('content', localizedUrl.href);
      } catch (e) { /* keep the static canonical */ }
    }
  }

  function writeUrlLang(lang) {
    try {
      var url = new URL(window.location.href);
      if (lang === CFG.defaultLang) url.searchParams.delete('lang');
      else url.searchParams.set('lang', lang);
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    } catch (e) { /* file:// or older browser */ }
  }

  function setLanguage(lang, opts) {
    if (CFG.langs.indexOf(lang) === -1) lang = CFG.defaultLang;
    currentLang = lang;
    root.setAttribute('lang', lang);
    root.setAttribute('dir', CFG.rtlLangs.indexOf(lang) !== -1 ? 'rtl' : 'ltr');
    root.setAttribute('data-lang', lang);

    $$('[data-i18n], [data-i18n-html]').forEach(function (el) {
      var htmlKey = el.getAttribute('data-i18n-html');
      var key = htmlKey || el.getAttribute('data-i18n');
      /* If an older cached dictionary is missing a newer key, keep the
         already-rendered static text instead of exposing the raw key. */
      if (!hasTranslation(key, lang)) return;
      var value = t(key, lang);
      if (htmlKey) el.innerHTML = value;
      else if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.value = value;
      else el.textContent = value;
    });

    ['placeholder', 'aria-label', 'title', 'alt'].forEach(function (attr) {
      $$('[data-i18n-' + attr + ']').forEach(function (el) {
        var key = el.getAttribute('data-i18n-' + attr);
        if (!hasTranslation(key, lang)) return;
        el.setAttribute(attr, t(key, lang));
      });
    });

    $$('[data-lang-option]').forEach(function (btn) {
      if (btn.tagName === 'A') {
        var activeLink = btn.getAttribute('data-lang-option') === lang;
        if (activeLink) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
        return;
      }
      var active = btn.getAttribute('data-lang-option') === lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    var current = $('[data-current-lang]');
    if (current) current.textContent = lang.toUpperCase();

    updateMeta(lang);
    updateMessengerLinks(lang);
    renderCart();
    updateRecipientLabels();
    updateOrderPlatform();

    if (!opts || opts.persist !== false) {
      try { localStorage.setItem(CFG.storage.lang, lang); } catch (e) {}
      if (!opts || opts.url !== false) writeUrlLang(lang);
    }

    try { window.scrollTo(0, window.scrollY || window.pageYOffset || 0); } catch (e) {}

    var status = $('#a11y-status');
    if (status) status.textContent = t('lang.' + lang, lang);

    try {
      doc.dispatchEvent(new CustomEvent('ravand:langchange', { detail: { lang: lang } }));
    } catch (e) {
      var evt = doc.createEvent('CustomEvent');
      evt.initCustomEvent('ravand:langchange', false, false, { lang: lang });
      doc.dispatchEvent(evt);
    }
  }

  /* ---------- contact links ---------- */

  function updateMessengerLinks(lang) {
    var texts = {
      whatsapp: t('contact.whatsappText', lang),
      telegram: t('contact.telegramText', lang)
    };
    (CFG.orderPlatforms || []).forEach(function (platform) {
      $$('[data-messenger="' + platform.id + '"], [data-' + platform.id + ']').forEach(function (link) {
        var text = texts[platform.id] || texts.whatsapp;
        link.setAttribute('href', platform.href(text));
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener');
      });
    });
  }

  /* ---------- cart ---------- */

  function loadCart() {
    try {
      var raw = localStorage.getItem(CFG.storage.cart);
      var parsed = raw ? JSON.parse(raw) : [];
      cart = Array.isArray(parsed) ? parsed.filter(function (i) { return i && i.id && i.slug; }) : [];
    } catch (e) { cart = []; }
  }

  function saveCart() {
    try { localStorage.setItem(CFG.storage.cart, JSON.stringify(cart)); } catch (e) {}
    renderCart();
  }

  function cartCount() {
    return cart.reduce(function (n, item) { return n + (Number(item.qty) || 0); }, 0);
  }

  function cartTotal() {
    var total = 0;
    var complete = true;
    cart.forEach(function (item) {
      if (item.priceFinal === null || item.priceFinal === undefined) { complete = false; return; }
      total += Number(item.priceFinal) * (Number(item.qty) || 0);
    });
    return { total: total, complete: complete };
  }

  function normalizeItem(item) {
    return {
      id: item.id,
      slug: item.slug,
      title: item.title && typeof item.title === 'object' ? item.title : { fa: String(item.title || ''), en: String(item.title || ''), ar: String(item.title || '') },
      priceFinal: item.priceFinal === undefined ? null : item.priceFinal,
      pricingStatus: item.pricingStatus || (item.priceFinal === null || item.priceFinal === undefined ? 'pending' : 'confirmed'),
      woodBase: item.woodBase || null,
      category: item.category || '',
      image: item.image || '',
      qty: Math.max(1, parseInt(item.qty, 10) || 1)
    };
  }

  function addToCart(item, options) {
    if (!item || !item.id || !item.slug) return;
    var found = cart.filter(function (i) { return i.id === item.id; })[0];
    if (found) found.qty = (Number(found.qty) || 0) + (Number(item.qty) || 1);
    else cart.push(normalizeItem(item));
    saveCart();
    showToast(t('toast.added'), 'added');
    if (!options || options.open !== false) openCart();
  }

  function removeFromCart(id) {
    cart = cart.filter(function (i) { return i.id !== id; });
    saveCart();
    showToast(t('toast.removed'), 'removed');
  }

  function setQty(id, qty) {
    var next = parseInt(qty, 10);
    var item = cart.filter(function (i) { return i.id === id; })[0];
    if (!item) return;
    if (!next || next < 1) { removeFromCart(id); return; }
    item.qty = next;
    saveCart();
  }

  function renderCart() {
    var badge = $('[data-cart-count]');
    var count = cartCount();
    if (badge) {
      badge.textContent = formatNumber(count, currentLang);
      badge.classList.toggle('is-empty', count === 0);
    }
    var cartBtn = $('[data-cart-open]');
    if (cartBtn) cartBtn.setAttribute('aria-label', t('a11y.cart') + (count ? ' (' + count + ')' : ''));

    var list = $('[data-cart-items]');
    var empty = $('[data-cart-empty]');
    var footer = $('[data-cart-footer]');
    if (!list) return;

    if (!cart.length) {
      list.innerHTML = '';
      if (empty) empty.hidden = false;
      if (footer) footer.hidden = true;
      updateTotals();
      return;
    }

    if (empty) empty.hidden = true;
    if (footer) footer.hidden = false;

    list.innerHTML = cart.map(function (item) {
      var title = localizedTitle(item);
      var woodBaseName = item.woodBase && item.woodBase.name ? localizedField(item.woodBase.name) : '';
      var url = CFG.productUrl(item.slug);
      var priced = item.priceFinal !== null && item.priceFinal !== undefined;
      var linePrice = priced
        ? '<span class="cart-item__price">' + escapeHtml(formatPrice(item.priceFinal)) + '</span>'
        : '<span class="cart-item__pending">' + escapeHtml(t('cart.pendingPrice')) + '</span>';
      var thumb = '' +
        '<a class="cart-item__thumb" href="' + escapeHtml(url) + '" aria-label="' + escapeHtml(t('common.viewDetails') + ' — ' + title) + '">' +
          '<span class="cart-item__thumb-art" aria-hidden="true">' +
            '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
            '<ellipse cx="24" cy="24" rx="19" ry="8" fill="none" stroke="#B6A06A" stroke-width="1.1" transform="rotate(-34 24 24)"/>' +
            '<circle cx="24" cy="24" r="4" fill="currentColor"/></svg>' +
          '</span>' +
          (item.image ? '<img src="' + escapeHtml(item.image) + '" alt="" loading="lazy" decoding="async" data-fallback="' + escapeHtml(title) + '">' : '') +
        '</a>';
      return '' +
        '<li class="cart-item" data-cart-id="' + escapeHtml(item.id) + '">' +
          thumb +
          '<div class="cart-item__main">' +
            '<a class="cart-item__title" href="' + escapeHtml(url) + '">' + escapeHtml(title) + '</a>' +
            '<p class="cart-item__cat">' + escapeHtml(localizedField(item.category)) + '</p>' +
            (woodBaseName ? '<p class="cart-item__option">' + escapeHtml(t('product.woodBaseLabel')) + ': ' + escapeHtml(woodBaseName) + '</p>' : '') +
            '<div class="cart-item__row">' +
              '<div class="qty" role="group" aria-label="' + escapeHtml(t('cart.qty')) + '">' +
                '<button type="button" class="qty__btn" data-cart-dec="' + escapeHtml(item.id) + '" aria-label="' + escapeHtml(t('cart.qty')) + ' −">−</button>' +
                '<span class="qty__value">' + escapeHtml(formatNumber(item.qty)) + '</span>' +
                '<button type="button" class="qty__btn" data-cart-inc="' + escapeHtml(item.id) + '" aria-label="' + escapeHtml(t('cart.qty')) + ' +">+</button>' +
              '</div>' +
              linePrice +
            '</div>' +
            '<a class="cart-item__link" href="' + escapeHtml(url) + '">' + escapeHtml(t('common.viewDetails')) +
              '<svg aria-hidden="true"><use href="#icon-arrow"></use></svg>' +
            '</a>' +
          '</div>' +
          '<button type="button" class="cart-item__remove" data-cart-remove="' + escapeHtml(item.id) + '" aria-label="' + escapeHtml(t('cart.remove')) + '">' +
            '<svg aria-hidden="true"><use href="#icon-close"></use></svg>' +
          '</button>' +
        '</li>';
    }).join('');

    updateTotals();
    initImageFallbacks();
  }

  function updateTotals() {
    var footer = $('[data-cart-footer]');
    var totalEl = $('[data-cart-total]');
    var noteEl = $('[data-cart-total-note]');
    if (!totalEl) return;
    var sum = cartTotal();
    if (!cart.length) {
      totalEl.textContent = formatPrice(0);
      if (noteEl) noteEl.textContent = '';
      return;
    }
    if (sum.complete) {
      totalEl.textContent = formatPrice(sum.total);
      if (noteEl) noteEl.textContent = '';
    } else {
      totalEl.textContent = t('cart.inquiry');
      if (noteEl) noteEl.textContent = t('cart.pendingPrice');
    }
    var countEl = $('[data-cart-items-count]');
    if (countEl) countEl.textContent = formatNumber(cartCount()) + ' ' + t('cart.items');
    if (footer) footer.hidden = false;
  }

  function updateRecipientLabels() {
    $$('[data-cart-name]').forEach(function (el) { el.placeholder = t('cart.namePlaceholder'); });
    $$('[data-cart-notes]').forEach(function (el) { el.placeholder = t('cart.notesPlaceholder'); });
  }

  function cartRequestMeta() {
    return {
      name: ($('[data-cart-name]') && $('[data-cart-name]').value.trim()) || '',
      notes: ($('[data-cart-notes]') && $('[data-cart-notes]').value.trim()) || ''
    };
  }

  function buildMessage() {
    var meta = cartRequestMeta();
    var lines = [t('cart.requestTitle'), '', t('cart.orderIntro')];
    if (meta.name) lines.push(t('cart.name') + ': ' + meta.name);
    lines.push('');
    cart.forEach(function (item, index) {
      var line = (index + 1) + '. ' + localizedTitle(item) + ' × ' + formatNumber(item.qty);
      if (item.woodBase && item.woodBase.name) line += ' — ' + t('product.woodBaseLabel') + ': ' + localizedField(item.woodBase.name);
      if (item.priceFinal !== null && item.priceFinal !== undefined) line += ' — ' + formatPrice(item.priceFinal * item.qty);
      else line += ' — ' + t('cart.pendingPrice');
      lines.push(line);
      lines.push(CFG.productUrl(item.slug));
    });
    lines.push('');
    var sum = cartTotal();
    if (sum.complete) lines.push(t('cart.total') + ': ' + formatPrice(sum.total));
    else lines.push(t('cart.total') + ': ' + t('cart.inquiry'));
    if (meta.notes) { lines.push(''); lines.push(t('cart.notes') + ': ' + meta.notes); }
    lines.push('');
    lines.push(t('cart.messageFooter'));
    return lines.join('\n');
  }

  function currentPlatform() {
    var platforms = CFG.orderPlatforms || [];
    return platforms.filter(function (p) { return p.id === selectedPlatform; })[0] || platforms[0] || {
      id: 'whatsapp',
      labelKey: 'common.whatsapp',
      icon: 'icon-whatsapp',
      checkoutKey: 'cart.checkoutWhatsapp',
      noteKey: 'cart.noteWhatsapp',
      href: function (message) { return CFG.contact.whatsapp + '?text=' + encodeURIComponent(message); }
    };
  }

  /* The checkout button, its icon and the explanatory note follow the chosen
     platform; the message itself always comes from the single buildMessage(). */
  function updateOrderPlatform() {
    var platform = currentPlatform();
    var label = $('[data-cart-checkout-label]');
    if (label) label.textContent = t(platform.checkoutKey);
    var use = $('[data-cart-checkout-icon] use');
    if (use) use.setAttribute('href', '#' + platform.icon);
    var note = $('[data-cart-note]');
    if (note) note.textContent = t(platform.noteKey);
    $$('[data-order-platform]').forEach(function (input) {
      var active = input.value === platform.id;
      input.checked = active;
      var choice = input.closest('[data-platform-choice]');
      if (choice) choice.classList.toggle('is-active', active);
    });
  }

  function submitRequest() {
    if (!cart.length) return;
    var platform = currentPlatform();
    var url = platform.href(buildMessage());
    var opened = null;
    try { opened = window.open(url, '_blank', 'noopener'); } catch (e) { opened = null; }
    var confirmation = $('[data-cart-confirmation]');
    if (confirmation) {
      confirmation.hidden = false;
      confirmation.textContent = t('cart.confirmation').replace('{platform}', t(platform.labelKey)) +
        (opened ? '' : ' ' + t('cart.fallback'));
    }
  }

  function openCart() {
    if (cartOpen) return;
    cartOpen = true;
    lastFocus = doc.activeElement;
    var drawer = $('[data-cart-drawer]');
    var backdrop = $('[data-cart-backdrop]');
    if (drawer) { drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); drawer.inert = false; }
    if (backdrop) { backdrop.classList.add('is-open'); backdrop.setAttribute('aria-hidden', 'false'); }
    doc.body.classList.add('is-locked');
    var close = $('[data-cart-close]');
    if (close) setTimeout(function () { close.focus(); }, 320);
  }

  function closeCart() {
    if (!cartOpen) return;
    cartOpen = false;
    var drawer = $('[data-cart-drawer]');
    var backdrop = $('[data-cart-backdrop]');
    if (drawer) { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); drawer.inert = true; }
    if (backdrop) { backdrop.classList.remove('is-open'); backdrop.setAttribute('aria-hidden', 'true'); }
    doc.body.classList.remove('is-locked');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- language menu ---------- */

  function closeLangMenu() {
    var menu = $('[data-lang-menu]');
    var trigger = $('[data-lang-trigger]');
    if (!menu) return;
    menu.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }

  function toggleLangMenu() {
    var menu = $('[data-lang-menu]');
    var trigger = $('[data-lang-trigger]');
    if (!menu || !trigger) return;
    var open = menu.hidden;
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var first = menu.querySelector('button');
      if (first) first.focus();
    }
  }

  /* ---------- mobile menu ---------- */

  function openMenu() {
    if (menuOpen) return;
    menuOpen = true;
    lastFocus = doc.activeElement;
    var panel = $('[data-menu-panel]');
    var trigger = $('[data-menu-trigger]');
    if (panel) {
      panel.classList.add('is-open');
      panel.setAttribute('aria-hidden', 'false');
      panel.removeAttribute('inert');
    }
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    doc.body.classList.add('is-locked', 'menu-open');
    var close = $('[data-menu-close]');
    if (close) setTimeout(function () { close.focus(); }, 80);
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    var panel = $('[data-menu-panel]');
    var trigger = $('[data-menu-trigger]');
    if (panel) {
      panel.classList.remove('is-open');
      panel.setAttribute('aria-hidden', 'true');
    }
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    doc.body.classList.remove('is-locked', 'menu-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function trapFocus(e, container) {
    if (!container) return;
    var focusables = $$('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', container)
      .filter(function (el) { return el.offsetParent !== null || el === doc.activeElement; });
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- toast ---------- */

  function showToast(message, type) {
    var el = $('#ravand-toast');
    if (!el) {
      el = doc.createElement('div');
      el.id = 'ravand-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      doc.body.appendChild(el);
    }
    el.textContent = message;
    el.setAttribute('data-type', type || 'info');
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-visible'); }, 2800);
  }

  /* ---------- motion ---------- */

  function initReveals() {
    var nodes = $$('[data-reveal]');
    if (!nodes.length) return;
    var revealAll = function () {
      nodes.forEach(function (el) { el.classList.add('is-inview'); });
    };
    if (!('IntersectionObserver' in window) || reduceMotion) {
      revealAll();
      return;
    }
    try {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            observer.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      nodes.forEach(function (el, i) {
        if (!el.style.getPropertyValue('--reveal-delay')) el.style.setProperty('--reveal-delay', Math.min(i % 4, 3) * 70 + 'ms');
        observer.observe(el);
      });
      /* Elements already in the viewport are revealed immediately, before the
         `reveal-enabled` class is applied, so the first paint has no hole. */
      nodes.forEach(function (el) {
        var rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) el.classList.add('is-inview');
      });
    } catch (e) {
      /* A broken observer must never hide the page. */
      revealAll();
    }
  }

  function initHero() {
    var ready = function () { doc.body.classList.add('is-loaded'); };
    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) {
      doc.fonts.ready.then(ready, ready);
    }
    setTimeout(ready, 700);
  }

  function initScrollEffects() {
    var header = $('[data-header]');
    var parallaxNodes = $$('[data-parallax]');
    var ticking = false;

    function frame() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset || 0;
      if (header) header.classList.toggle('is-scrolled', y > 24);
      if (!reduceMotion && window.innerWidth > 760) {
        parallaxNodes.forEach(function (el) {
          var speed = parseFloat(el.getAttribute('data-parallax')) || 0.08;
          var rect = el.getBoundingClientRect();
          if (rect.bottom > -200 && rect.top < window.innerHeight + 200) {
            el.style.transform = 'translate3d(0,' + (y * speed).toFixed(2) + 'px,0)';
          }
        });
      }
    }

    function onScroll() {
      if (!ticking) { ticking = true; window.requestAnimationFrame(frame); }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    frame();
  }

  function initShare() {
    $$('[data-share]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var url = window.location.href;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () {
            showToast(t('toast.copied'), 'copied');
          });
        } else {
          showToast(url, 'copied');
        }
      });
    });
  }

  function initImageFallbacks() {
    $$('img[data-fallback]').forEach(function (img) {
      if (img.getAttribute('data-fallback-bound')) return;
      img.setAttribute('data-fallback-bound', '1');
      img.addEventListener('error', function () {
        var wrap = img.closest('[data-image-wrap]') || img.parentNode;
        if (wrap) wrap.classList.add('is-missing');
        img.setAttribute('hidden', 'hidden');
      });
      if (img.complete && img.naturalWidth === 0) {
        var wrap = img.closest('[data-image-wrap]') || img.parentNode;
        if (wrap) wrap.classList.add('is-missing');
        img.setAttribute('hidden', 'hidden');
      }
    });

    $$('img[data-logo]').forEach(function (img) {
      if (img.getAttribute('data-logo-bound')) return;
      img.setAttribute('data-logo-bound', '1');
      var show = function () {
        if (img.naturalWidth > 0 && img.parentNode) img.parentNode.classList.add('has-logo');
      };
      img.addEventListener('load', show);
      img.addEventListener('error', function () {
        img.hidden = true;
        if (img.parentNode) img.parentNode.classList.remove('has-logo');
      });
      if (img.complete && img.naturalWidth > 0) show();
    });

    $$('img[data-catalog-image]').forEach(function (img) {
      if (img.getAttribute('data-catalog-bound')) return;
      img.setAttribute('data-catalog-bound', '1');
      var show = function () { img.classList.add('is-visible'); };
      var hide = function () { img.classList.remove('is-visible'); };
      img.addEventListener('load', show);
      img.addEventListener('error', hide);
      if (img.complete && img.naturalWidth > 0) show();
    });
  }

  function initContactLinks() {
    $$('[data-call]').forEach(function (a) { a.setAttribute('href', CFG.contact.tel); });
    $$('[data-sms]').forEach(function (a) { a.setAttribute('href', CFG.contact.sms); });
    $$('[data-website]').forEach(function (a) { a.setAttribute('href', CFG.social.website); });
    $$('[data-instagram]').forEach(function (a) { a.setAttribute('href', CFG.social.instagram); });
    $$('[data-linkedin]').forEach(function (a) { a.setAttribute('href', CFG.social.linkedin); });
    $$('[data-project-request]').forEach(function (a) {
      a.setAttribute('href', CFG.social.projectRequest);
      if (!a.getAttribute('target')) a.setAttribute('target', '_blank');
      if (!a.getAttribute('rel')) a.setAttribute('rel', 'noopener');
    });
  }

  function initEvents() {
    var langTrigger = $('[data-lang-trigger]');
    if (langTrigger) langTrigger.addEventListener('click', function (e) { e.stopPropagation(); toggleLangMenu(); });

    $$('[data-lang-option]').forEach(function (btn) {
      if (btn.tagName === 'A') return;
      btn.addEventListener('click', function () {
        setLanguage(btn.getAttribute('data-lang-option'));
        closeLangMenu();
        showToast(t('toast.lang'), 'lang');
      });
    });

    doc.addEventListener('click', function (e) {
      if (!e.target.closest('.lang')) closeLangMenu();
    });

    var cartTrigger = $('[data-cart-open]');
    if (cartTrigger) cartTrigger.addEventListener('click', openCart);
    $$('[data-cart-close]').forEach(function (b) { b.addEventListener('click', closeCart); });
    var backdrop = $('[data-cart-backdrop]');
    if (backdrop) backdrop.addEventListener('click', closeCart);

    var menuTrigger = $('[data-menu-trigger]');
    if (menuTrigger) menuTrigger.addEventListener('click', openMenu);
    $$('[data-menu-close]').forEach(function (b) { b.addEventListener('click', closeMenu); });
    $$('[data-menu-link]').forEach(function (a) { a.addEventListener('click', closeMenu); });

    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeLangMenu();
        if (cartOpen) closeCart();
        if (menuOpen) closeMenu();
      }
      if (e.key === 'Tab') {
        if (cartOpen) trapFocus(e, $('[data-cart-drawer]'));
        else if (menuOpen) trapFocus(e, $('[data-menu-panel]'));
        else if (!$('[data-lang-menu]') || $('[data-lang-menu]').hidden === false) {
          if ($('[data-lang-menu]') && !$('[data-lang-menu]').hidden) trapFocus(e, $('[data-lang-menu]'));
        }
      }
    });

    var cartItems = $('[data-cart-items]');
    if (cartItems) {
      cartItems.addEventListener('click', function (e) {
        var inc = e.target.closest('[data-cart-inc]');
        var dec = e.target.closest('[data-cart-dec]');
        var remove = e.target.closest('[data-cart-remove]');
        if (inc) {
          var item = cart.filter(function (i) { return i.id === inc.getAttribute('data-cart-inc'); })[0];
          if (item) { setQty(item.id, item.qty + 1); showToast(t('cart.qtyChanged'), 'added'); }
        }
        if (dec) {
          var item2 = cart.filter(function (i) { return i.id === dec.getAttribute('data-cart-dec'); })[0];
          if (item2) { setQty(item2.id, item2.qty - 1); showToast(t('cart.qtyChanged'), 'added'); }
        }
        if (remove) removeFromCart(remove.getAttribute('data-cart-remove'));
      });
    }

    $$('[data-order-platform]').forEach(function (input) {
      input.addEventListener('change', function () {
        if (!input.checked) return;
        selectedPlatform = input.value;
        updateOrderPlatform();
      });
    });

    var checkout = $('[data-cart-checkout]');
    if (checkout) checkout.addEventListener('click', submitRequest);

    $$('[data-share]').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); });
    });
  }

  /* ---------- boot ---------- */

  function boot() {
    try {
      loadCart();
      initContactLinks();
      initImageFallbacks();
      initEvents();
      setLanguage(resolveLang(), { persist: false, url: false });
      renderCart();
      initReveals();
      initHero();
      initScrollEffects();
      initShare();
      $$('a[target="_blank"]').forEach(function (a) {
        if (!a.getAttribute('rel')) a.setAttribute('rel', 'noopener');
      });
      /* Only enable reveal animations after boot has finished successfully.
         Until then every section stays visible (progressive enhancement). */
      root.classList.add('reveal-enabled');
    } catch (err) {
      /* Fail safe: no `reveal-enabled`, so all content remains visible. */
      if (window.console && window.console.error) window.console.error('[RAVAND] boot failed:', err);
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* ---------- public API (used by store and product pages) ---------- */

  window.RAVAND = {
    config: CFG,
    t: t,
    get lang() { return currentLang; },
    formatNumber: formatNumber,
    formatPrice: formatPrice,
    localizedTitle: localizedTitle,
    localizedField: localizedField,
    escapeHtml: escapeHtml,
    setLanguage: setLanguage,
    toast: showToast,
    openCart: openCart,
    closeCart: closeCart,
    refreshCart: renderCart,
    refreshImages: initImageFallbacks,
    cart: {
      add: addToCart,
      remove: removeFromCart,
      setQty: setQty,
      get items() { return cart.slice(); },
      count: cartCount,
      total: cartTotal,
      clear: function () { cart = []; saveCart(); }
    },
    productUrl: CFG.productUrl,
    imageUrl: CFG.productImage,
    order: {
      platforms: (CFG.orderPlatforms || []).map(function (p) { return p.id; }),
      get platform() { return currentPlatform().id; },
      select: function (id) {
        if ((CFG.orderPlatforms || []).some(function (p) { return p.id === id; })) {
          selectedPlatform = id;
          updateOrderPlatform();
        }
      },
      message: buildMessage
    }
  };
})();
