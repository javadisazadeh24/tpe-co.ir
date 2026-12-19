/* ==========================================================================
   RAVAND FabLab — store page
   Loads products.json, categories.json, collections.json and the image
   manifest, then renders editorial-collection filters, technical category
   filters, search, sorting, request buttons and language-aware results.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAVAND_CONFIG;
  var R = window.RAVAND;
  var C = window.RAVAND_CATALOG;

  var state = {
    products: [],
    categories: [],
    collections: [],
    partner: null,
    editorial: [],
    byId: {},
    query: '',
    collection: 'all',
    category: 'all',
    priceAvailability: 'all',
    sort: 'featured',
    ready: false,
    error: false
  };

  var el = {};

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function t(key) { return R.t(key); }
  function lang() { return R.lang || CFG.defaultLang; }
  function esc(value) { return R.escapeHtml(value); }

  function pickLocalized(value, l) {
    if (!value) return '';
    var language = l || lang();
    return typeof value === 'object' ? (value[language] || value.fa || '') : String(value);
  }

  function normalize(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[\u064A\u0649]/g, '\u06CC')
      .replace(/\u0643/g, '\u06A9')
      .replace(/[٠-٩]/g, function (digit) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)); })
      .replace(/\u200c/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function collectionMeta(key) {
    if (key === 'partner') return state.partner || { key: 'partner', name: { fa: 'محصول همکار', en: 'Partner product', ar: 'منتج شريك' } };
    return state.collections.filter(function (c) { return c.key === key; })[0] || null;
  }

  function collectionName(key, l) {
    var keyName = 'collection.' + key + '.name';
    var label = R.t(keyName, l);
    if (label && label !== keyName) return label;
    var meta = collectionMeta(key);
    if (!meta) return key;
    return (meta.name && (meta.name[l || lang()] || meta.name.fa)) || key;
  }

  function searchText(product) {
    var parts = [
      product.name.fa, product.name.en, product.name.ar,
      product.category.fa, product.category.en, product.category.ar,
      product.summary && product.summary.fa, product.summary && product.summary.en, product.summary && product.summary.ar,
      product.description && product.description.fa, product.description && product.description.en, product.description && product.description.ar,
      product.searchAliases && product.searchAliases.fa, product.searchAliases && product.searchAliases.en, product.searchAliases && product.searchAliases.ar,
      (product.categoryKeys || []).join(' '),
      product.slug
    ];
    if (product.collection) {
      ['fa', 'en', 'ar'].forEach(function (l) { parts.push(collectionName(product.collection, l)); });
    }
    var tech = product.technical || {};
    ['use', 'customization', 'material'].forEach(function (field) {
      var value = tech[field];
      if (value && typeof value === 'object') {
        parts.push(value.fa, value.en, value.ar);
      }
    });
    return normalize(parts.join(' '));
  }

  function productPrice(product) {
    if (!product.price || product.price.amount == null) return null;
    return Number(product.price.amount);
  }

  function matchesQuery(product) {
    if (!state.query) return true;
    return searchText(product).indexOf(normalize(state.query)) !== -1;
  }

  function matchesCategory(product, category) {
    if (!category || category === 'all') return true;
    var categories = product.categoryKeys || [product.categoryKey];
    return categories.indexOf(category) !== -1;
  }

  function matchesCollection(product, collection) {
    if (!collection || collection === 'all') return true;
    return product.collection === collection;
  }

  function matches(product) {
    var pending = !product.price || product.price.amount == null || product.price.status === 'quote' || product.price_status === 'inquiry';
    if (!matchesCollection(product, state.collection)) return false;
    if (!matchesCategory(product, state.category)) return false;
    if (state.priceAvailability === 'priced' && pending) return false;
    if (state.priceAvailability === 'inquiry' && !pending) return false;
    return matchesQuery(product);
  }

  function filtered() {
    var list = state.products.filter(matches);

    list.sort(function (a, b) {
      var pa = productPrice(a);
      var pb = productPrice(b);

      if (state.sort === 'price-asc' || state.sort === 'price-desc') {
        if (pa == null && pb == null) return a.order - b.order;
        if (pa == null) return 1;
        if (pb == null) return -1;
        return state.sort === 'price-asc' ? pa - pb : pb - pa;
      }

      if (state.sort === 'name') {
        return C.nameOf(a).localeCompare(C.nameOf(b), lang());
      }

      if (state.sort === 'newest') return b.order - a.order;

      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.order - b.order;
    });

    return list;
  }

  function syncUrl() {
    try {
      var url = new URL(window.location.href);
      if (state.query) url.searchParams.set('q', state.query);
      else url.searchParams.delete('q');
      if (state.category !== 'all') url.searchParams.set('cat', state.category);
      else url.searchParams.delete('cat');
      if (state.collection !== 'all') url.searchParams.set('collection', state.collection);
      else url.searchParams.delete('collection');
      if (state.priceAvailability !== 'all') url.searchParams.set('price', state.priceAvailability);
      else url.searchParams.delete('price');
      if (state.sort !== 'featured') url.searchParams.set('sort', state.sort);
      else url.searchParams.delete('sort');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      updateRobots();
    } catch (e) { /* file:// or older browser */ }
  }

  function readUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = params.get('q');
      var cat = params.get('cat');
      var collection = params.get('collection') || params.get('col');
      var priceAvailability = params.get('price');
      var sort = params.get('sort');
      if (q) state.query = q;
      if (cat && cat !== 'all') state.category = cat;
      if (collection && collection !== 'all') state.collection = collection;
      if (priceAvailability === 'priced' || priceAvailability === 'inquiry') state.priceAvailability = priceAvailability;
      if (sort) state.sort = sort;
    } catch (e) { /* ignore */ }
  }

  function countLabel(count) {
    return t('store.resultsOf').replace('{n}', R.formatNumber(count));
  }

  function localizedUrl(base, l) {
    var url = new URL(base);
    url.searchParams.delete('lang');
    var pathname = url.pathname.replace(/\/store\/(?:en|ar)\//, '/store/');
    if ((l || lang()) !== CFG.defaultLang) pathname = pathname.replace('/store/', '/store/' + (l || lang()) + '/');
    url.pathname = pathname;
    return url.href;
  }

  function updateRobots() {
    var meta = document.querySelector('meta[name="robots"]');
    if (!meta) return;
    var params = new URLSearchParams(window.location.search);
    var filteredState = ['q', 'cat', 'collection', 'col', 'sort', 'price'].some(function (key) { return params.has(key); });
    meta.setAttribute('content', filteredState ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1');
  }

  function updateTitle() {
    try {
      document.title = t('store.pageTitle') + ' | ' + t('store.title');
      var canonical = document.querySelector('link[rel="canonical"]');
      var href = canonical ? localizedUrl(canonical.href) : localizedUrl('https://tpe-co.ir/fablab/store/');
      if (canonical) canonical.href = href;
      var ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) ogUrl.setAttribute('content', href);
      var ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', t('store.pageTitle') + ' | ' + t('store.title'));
      var ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', t('store.schemaDescription'));
      var desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute('content', t('store.schemaDescription'));
      var twTitle = document.querySelector('meta[name="twitter:title"]');
      if (twTitle) twTitle.setAttribute('content', t('store.pageTitle') + ' | ' + t('store.title'));
      var twDesc = document.querySelector('meta[name="twitter:description"]');
      if (twDesc) twDesc.setAttribute('content', t('store.schemaDescription'));
    } catch (e) {}
  }

  function updateStructuredData() {
    var script = $('script[type="application/ld+json"]');
    if (!script) return;
    try {
      var structured = JSON.parse(script.textContent);
      var pageUrl = localizedUrl('https://tpe-co.ir/fablab/store/');
      (structured['@graph'] || []).forEach(function (node) {
        var types = [].concat(node['@type'] || []);
        if (types.indexOf('CollectionPage') !== -1) {
          node.url = pageUrl;
          node.name = t('store.pageTitle');
          node.description = t('store.schemaDescription');
          node.inLanguage = lang();
          if (node.mainEntity) {
            node.mainEntity.numberOfItems = state.products.length;
          }
        }
        if (types.indexOf('WebPage') !== -1 || types.indexOf('WebSite') !== -1) {
          if (types.indexOf('WebSite') === -1) {
            node.url = pageUrl;
            node.name = t('store.pageTitle');
            node.description = t('store.schemaDescription');
          }
        }
        if (types.indexOf('ItemList') !== -1) {
          node.numberOfItems = state.products.length;
          (node.itemListElement || []).forEach(function (item) {
            var slug = (item.url || '').split('/').filter(Boolean).pop();
            var product = state.byId[slug] || state.products.filter(function (p) { return p.slug === slug; })[0];
            if (product) {
              item.name = C.nameOf(product);
              item.url = localizedUrl('https://tpe-co.ir/fablab/store/products/' + product.slug + '/');
            } else if (item.url) {
              item.url = localizedUrl(item.url);
            }
          });
        }
        if (types.indexOf('BreadcrumbList') !== -1) {
          (node.itemListElement || []).forEach(function (item) {
            if (item.position === 2) item.name = t('store.pageTitle');
            else if (item.position === 1) item.name = t('brand.mark');
            if (item.item) item.item = localizedUrl(item.item);
          });
        }
      });
      script.textContent = JSON.stringify(structured).replace(/</g, '\\u003c');
    } catch (e) { /* keep static structured data if parsing fails */ }
  }

  function chipMarkup(options) {
    var active = options.active;
    var dot = options.accent
      ? '<span class="cat-chip__dot" aria-hidden="true" style="background:' + esc(options.accent) + '"></span>'
      : '';
    var style = options.accent ? ' style="--collection-accent:' + esc(options.accent) + '"' : '';
    return '<button class="cat-chip' + (options.className ? ' ' + options.className : '') + (active ? ' is-active' : '') + '" type="button"' + style + ' ' +
      'data-store-' + options.kind + '="' + esc(options.key) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
      dot +
      '<span>' + esc(options.name) + '</span>' +
      '<span class="cat-chip__count">' + esc(R.formatNumber(options.count)) + '</span>' +
    '</button>';
  }

  function renderCollections() {
    if (!el.collections) return;
    var items = [{
      key: 'all',
      name: t('store.collectionAll'),
      accent: '',
      count: state.products.filter(function (p) {
        return matchesCategory(p, state.category) && matchesQuery(p);
      }).length
    }];
    state.editorial.forEach(function (collection) {
      items.push({
        key: collection.key,
        name: collectionName(collection.key),
        accent: collection.accent,
        count: state.products.filter(function (p) {
          return p.collection === collection.key && matchesCategory(p, state.category) && matchesQuery(p);
        }).length
      });
    });
    if (state.partner) {
      items.push({
        key: 'partner',
        name: collectionName('partner'),
        accent: '#b6a06a',
        count: state.products.filter(function (p) {
          return p.collection === 'partner' && matchesCategory(p, state.category) && matchesQuery(p);
        }).length
      });
    }
    el.collections.innerHTML = items.map(function (item) {
      return chipMarkup({
        kind: 'collection',
        key: item.key,
        name: item.name,
        accent: item.accent,
        active: state.collection === item.key,
        count: item.count,
        className: 'cat-chip--collection'
      });
    }).join('');
  }

  function renderCategories() {
    if (!el.categories) return;
    var items = [{
      key: 'all',
      name: t('store.categoryAll'),
      count: state.products.filter(function (p) {
        return matchesCollection(p, state.collection) && matchesQuery(p);
      }).length
    }].concat(state.categories.map(function (cat) {
      return {
        key: cat.key,
        name: cat.name[lang()] || cat.name.fa,
        count: state.products.filter(function (p) {
          return matchesCollection(p, state.collection) && matchesQuery(p) &&
            (p.categoryKeys || [p.categoryKey]).indexOf(cat.key) !== -1;
        }).length
      };
    }));

    el.categories.innerHTML = items.map(function (cat) {
      return chipMarkup({
        kind: 'cat',
        key: cat.key,
        name: cat.name,
        active: state.category === cat.key,
        count: cat.count
      });
    }).join('');
  }

  function renderCollectionIntro() {
    if (!el.collectionIntro) return;
    if (!state.collection || state.collection === 'all') {
      el.collectionIntro.hidden = true;
      el.collectionIntro.innerHTML = '';
      return;
    }
    var meta = collectionMeta(state.collection);
    if (!meta) {
      el.collectionIntro.hidden = true;
      el.collectionIntro.innerHTML = '';
      return;
    }
    var l = lang();
    var slogan = pickLocalized(meta.slogan, l);
    var intro = pickLocalized(meta.intro, l) || pickLocalized(meta.note, l);
    el.collectionIntro.hidden = false;
    el.collectionIntro.style.setProperty('--collection-accent', meta.accent || '#164D3B');
    el.collectionIntro.innerHTML =
      '<p class="store-collection-intro__eyebrow">' +
        '<span class="store-collection-intro__dot" aria-hidden="true"></span>' +
        '<span dir="ltr">' + esc(meta.latin || '') + '</span>' +
      '</p>' +
      '<h3 class="store-collection-intro__title">' + esc(collectionName(state.collection, l)) + '</h3>' +
      (slogan ? '<p class="store-collection-intro__slogan">' + esc(slogan) + '</p>' : '') +
      (intro ? '<p class="store-collection-intro__text">' + esc(intro) + '</p>' : '');
  }

  var collectionObserver = null;

  function observeCollectionCards() {
    if (!el.collectionCards) return;
    var cards = $$('.collection-card', el.collectionCards);
    if (collectionObserver) {
      collectionObserver.disconnect();
      collectionObserver = null;
    }
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window) || reduceMotion) {
      cards.forEach(function (card) { card.classList.add('is-visible'); });
      return;
    }
    collectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        collectionObserver.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    try {
      cards.forEach(function (card) { collectionObserver.observe(card); });
    } catch (e) {
      cards.forEach(function (card) { card.classList.add('is-visible'); });
    }
  }

  function renderCollectionMarquee() {
    if (!el.collectionMarquee) return;
    var names = state.editorial.map(function (meta) { return collectionName(meta.key, lang()); });
    var sequence = names.concat(names);
    el.collectionMarquee.innerHTML = '<div class="store-editorial__marquee-track">' +
      sequence.map(function (name) { return '<span>' + esc(name) + '</span>'; }).join('') +
      '</div>';
  }

  function renderCollectionCards() {
    if (!el.collectionCards || !state.editorial.length) return;
    var l = lang();
    el.collectionCards.innerHTML = state.editorial.map(function (meta, index) {
      var count = state.products.filter(function (p) { return p.collection === meta.key; }).length;
      return '<article class="collection-card" role="listitem" style="--collection-accent:' + esc(meta.accent || '#164D3B') + '; --i:' + index + '">' +
        '<span class="collection-card__watermark" aria-hidden="true" dir="ltr">' + esc(meta.latin || '') + '</span>' +
        '<p class="collection-card__eyebrow">' +
          '<span class="collection-card__dot" aria-hidden="true"></span>' +
          '<span dir="ltr">' + esc(meta.latin || '') + '</span>' +
          '<span class="collection-card__index" dir="ltr">' + esc(String(index + 1).padStart(2, '0')) + '</span>' +
        '</p>' +
        '<h3 class="collection-card__title">' + esc(collectionName(meta.key, l)) + '</h3>' +
        '<p class="collection-card__slogan">' + esc(pickLocalized(meta.slogan, l)) + '</p>' +
        '<p class="collection-card__text">' + esc(pickLocalized(meta.intro, l)) + '</p>' +
        '<div class="collection-card__foot">' +
          '<span class="collection-card__count">' + esc(R.formatNumber(count)) + ' ' + esc(t('store.statProducts')) + '</span>' +
          '<a class="collection-card__link" href="' + esc(CFG.localizedCollectionUrl(meta.key, lang())) + '">' +
            esc(t('store.viewCollection')) +
            '<svg aria-hidden="true"><use href="#icon-arrow"></use></svg>' +
          '</a>' +
        '</div>' +
      '</article>';
    }).join('');
    observeCollectionCards();
    renderCollectionMarquee();
  }

  function render() {
    if (!el.grid) return;

    if (state.error) {
      if (el.loading) el.loading.hidden = true;
      if (el.empty) el.empty.hidden = true;
      if (el.error) el.error.hidden = false;
      if (el.results) el.results.hidden = false;
      return;
    }

    if (!state.ready) {
      if (el.loading) el.loading.hidden = false;
      if (el.error) el.error.hidden = true;
      if (el.empty) el.empty.hidden = true;
      return;
    }

    var list = filtered();

    if (el.loading) el.loading.hidden = true;
    if (el.error) el.error.hidden = true;
    if (el.count) el.count.textContent = countLabel(list.length);
    if (el.results) el.results.hidden = list.length === 0;

    if (!list.length) {
      el.grid.innerHTML = '';
      if (el.empty) el.empty.hidden = false;
      return;
    }

    if (el.empty) el.empty.hidden = true;
    el.grid.innerHTML = list.map(function (product) {
      return C.card(product);
    }).join('');

    if (R.refreshImages) R.refreshImages();
  }

  function renderAll() {
    renderCollections();
    renderCollectionCards();
    renderCategories();
    renderCollectionIntro();
    render();
  }

  function setCollection(key) {
    state.collection = key || 'all';
    syncUrl();
    renderAll();
  }

  function setCategory(key) {
    state.category = key || 'all';
    syncUrl();
    renderAll();
  }

  function updateSearchClear() {
    if (el.clearSearch) el.clearSearch.hidden = !state.query;
  }

  function updateStats() {
    if (el.statProducts) el.statProducts.textContent = R.formatNumber(state.products.length);
    if (el.statCategories) el.statCategories.textContent = R.formatNumber(state.categories.length);
    if (el.statCollections) el.statCollections.textContent = R.formatNumber(state.editorial.length);
  }

  function load() {
    if (!window.fetch || !Promise.all) { state.error = true; render(); return; }
    Promise.all([
      fetch(CFG.files.productsData).then(function (r) {
        if (!r.ok) throw new Error('products');
        return r.json();
      }),
      fetch(CFG.files.categoriesData).then(function (r) {
        if (!r.ok) throw new Error('categories');
        return r.json();
      }),
      fetch(CFG.files.collectionsData).then(function (r) {
        return r.ok ? r.json() : { collections: [] };
      }).catch(function () { return { collections: [] }; }),
      fetch(CFG.files.imagesData).then(function (r) {
        return r.ok ? r.json() : { products: {} };
      }).catch(function () { return { products: {} }; })
    ]).then(function (data) {
      state.products = (data[0].products || []).slice();
      state.categories = (data[1].categories || []).slice().sort(function (a, b) { return a.order - b.order; });
      var collections = data[2] || {};
      state.collections = (collections.collections || []).slice().sort(function (a, b) { return a.order - b.order; });
      state.editorial = state.collections.slice();
      state.partner = collections.partner || null;
      C.setImageManifest(data[3] || { products: {} });
      state.byId = {};
      state.products.forEach(function (p) { state.byId[p.id] = p; });
      state.ready = true;
      state.error = false;

      updateStats();
      renderAll();
      updateStructuredData();
    }).catch(function () {
      state.error = true;
      render();
    });
  }

  function addToRequest(id) {
    var product = state.byId[id];
    if (!product) return;
    if (product.woodBaseOptions && product.woodBaseOptions.length) {
      window.location.href = CFG.productUrl(product.slug);
      return;
    }
    var priced = product.price_status !== 'inquiry' && product.price && product.price.amount != null;
    R.cart.add({
      id: product.id,
      slug: product.slug,
      title: product.name,
      priceFinal: priced ? product.price.amount : null,
      pricingStatus: priced ? 'confirmed' : 'pending',
      category: product.category,
      image: C.thumbImage(product)
    });
  }

  function resetFilters() {
    state.query = '';
    state.category = 'all';
    state.collection = 'all';
    state.priceAvailability = 'all';
    state.sort = 'featured';
    if (el.search) el.search.value = '';
    if (el.priceFilter) el.priceFilter.value = 'all';
    if (el.sort) el.sort.value = 'featured';
    updateSearchClear();
    syncUrl();
    renderAll();
  }

  function bind() {
    el.search = $('[data-store-search]');
    el.clearSearch = $('[data-store-search-clear]');
    el.sort = $('[data-store-sort]');
    el.priceFilter = $('[data-store-price-filter]');
    el.collections = $('[data-store-collections]');
    el.collectionCards = $('[data-store-collection-cards]');
    el.collectionMarquee = $('[data-store-collection-marquee]');
    el.categories = $('[data-store-categories]');
    el.collectionIntro = $('[data-store-collection-intro]');
    el.grid = $('[data-store-grid]');
    el.count = $('[data-store-count]');
    el.empty = $('[data-store-empty]');
    el.error = $('[data-store-error]');
    el.loading = $('[data-store-loading]');
    el.results = $('[data-store-results]');
    el.statProducts = $('[data-store-stat-products]');
    el.statCategories = $('[data-store-stat-categories]');
    el.statCollections = $('[data-store-stat-collections]');

    if (el.search) {
      el.search.value = state.query;
      el.search.addEventListener('input', function () {
        state.query = el.search.value.trim();
        updateSearchClear();
        syncUrl();
        renderAll();
      });
    }

    if (el.clearSearch) {
      el.clearSearch.addEventListener('click', function () {
        state.query = '';
        if (el.search) { el.search.value = ''; el.search.focus(); }
        updateSearchClear();
        syncUrl();
        renderAll();
      });
    }

    if (el.sort) {
      el.sort.value = state.sort;
      el.sort.addEventListener('change', function () {
        state.sort = el.sort.value;
        syncUrl();
        render();
      });
    }

    if (el.priceFilter) {
      el.priceFilter.addEventListener('change', function () {
        state.priceAvailability = el.priceFilter.value;
        syncUrl();
        renderAll();
      });
    }

    if (el.collections) {
      el.collections.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-store-collection]');
        if (chip) setCollection(chip.getAttribute('data-store-collection'));
      });
    }

    if (el.collectionCards) {
      el.collectionCards.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-store-collection-card]');
        if (!btn) return;
        setCollection(btn.getAttribute('data-store-collection-card'));
        var target = document.getElementById('catalogue');
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    if (el.categories) {
      el.categories.addEventListener('click', function (e) {
        var chip = e.target.closest('[data-store-cat]');
        if (chip) setCategory(chip.getAttribute('data-store-cat'));
      });
    }

    if (el.grid) {
      el.grid.addEventListener('click', function (e) {
        var add = e.target.closest('[data-catalog-add]');
        if (add) {
          e.preventDefault();
          addToRequest(add.getAttribute('data-catalog-add'));
        }
      });
    }

    $$('[data-store-reset]').forEach(function (btn) {
      btn.addEventListener('click', resetFilters);
    });

    document.addEventListener('ravand:langchange', function () {
      if (el.sort) el.sort.value = state.sort;
      updateStats();
      renderAll();
      updateSearchClear();
      updateTitle();
      updateStructuredData();
    });
  }

  function init() {
    bind();
    readUrl();
    if (el.priceFilter) el.priceFilter.value = state.priceAvailability;
    updateSearchClear();
    updateTitle();
    updateRobots();
    if (el.sort) el.sort.value = state.sort;
    render();
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
