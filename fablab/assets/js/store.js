/* ==========================================================================
   RAVAND FabLab — store page
   Loads products.json + categories.json, then renders search, category
   filters, sorting, request buttons and language-aware results.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.RAVAND_CONFIG;
  var R = window.RAVAND;
  var C = window.RAVAND_CATALOG;

  var state = {
    products: [],
    categories: [],
    byId: {},
    query: '',
    category: 'all',
    sort: 'featured',
    ready: false,
    error: false
  };

  var el = {};

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function t(key) { return R.t(key); }
  function lang() { return R.lang || CFG.defaultLang; }

  function normalize(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[\u064A\u0649]/g, '\u06CC')
      .replace(/\u0643/g, '\u06A9')
      .replace(/\u200c/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function searchText(product) {
    return normalize([
      product.name.fa, product.name.en, product.name.ar,
      product.category.fa, product.category.en, product.category.ar,
      (product.categoryKeys || []).join(' '),
      product.slug
    ].join(' '));
  }

  function productPrice(product) {
    if (!product.price || product.price.amount == null) return null;
    return Number(product.price.amount);
  }

  function matches(product) {
    var categories = product.categoryKeys || [product.categoryKey];
    if (state.category !== 'all' && categories.indexOf(state.category) === -1) return false;
    if (!state.query) return true;
    return searchText(product).indexOf(state.query) !== -1;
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

      if (state.sort === 'discount') {
        var da = a.price && a.price.discount ? a.price.discount : 0;
        var db = b.price && b.price.discount ? b.price.discount : 0;
        if (da !== db) return db - da;
        return a.order - b.order;
      }

      if (state.sort === 'name') {
        return C.nameOf(a).localeCompare(C.nameOf(b), lang());
      }

      if (state.sort === 'newest') return a.order - b.order;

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
      if (state.sort !== 'featured') url.searchParams.set('sort', state.sort);
      else url.searchParams.delete('sort');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    } catch (e) { /* file:// or older browser */ }
  }

  function readUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = params.get('q');
      var cat = params.get('cat');
      var sort = params.get('sort');
      if (q) state.query = q;
      if (cat && cat !== 'all') state.category = cat;
      if (sort) state.sort = sort;
    } catch (e) { /* ignore */ }
  }

  function countLabel(count) {
    return t('store.resultsOf').replace('{n}', R.formatNumber(count));
  }

  function updateTitle() {
    try {
      document.title = t('store.pageTitle') + ' — ' + t('store.title');
      var canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) {
        var url = new URL(canonical.href);
        url.searchParams.delete('lang');
        if (lang() !== CFG.defaultLang) url.searchParams.set('lang', lang());
        canonical.href = url.href;
        var ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute('content', url.href);
      }
    } catch (e) {}
  }

  function updateStructuredData() {
    var script = $('script[type="application/ld+json"]');
    if (!script) return;
    try {
      var structured = JSON.parse(script.textContent);
      (structured['@graph'] || []).forEach(function (node) {
        if (node['@type'] === 'CollectionPage') {
          var canonical = new URL(node.url);
          canonical.searchParams.delete('lang');
          if (lang() !== CFG.defaultLang) canonical.searchParams.set('lang', lang());
          node.url = canonical.href;
          node.name = t('store.pageTitle');
          node.description = t('store.schemaDescription');
          var items = node.mainEntity && node.mainEntity.itemListElement || [];
          items.forEach(function (item) {
            var url = new URL(item.url);
            var parts = url.pathname.split('/').filter(Boolean);
            var slug = parts.pop();
            var product = state.products.filter(function (candidate) { return candidate.slug === slug; })[0];
            if (product) item.name = C.nameOf(product);
            url.searchParams.delete('lang');
            if (lang() !== CFG.defaultLang) url.searchParams.set('lang', lang());
            item.url = url.href;
          });
        }
      });
      script.textContent = JSON.stringify(structured).replace(/</g, '\\u003c');
    } catch (e) { /* keep static structured data if parsing fails */ }
  }

  function renderCategories() {
    if (!el.categories) return;
    var total = state.products.length;
    var items = [{
      key: 'all',
      name: t('store.categoryAll'),
      count: total
    }].concat(state.categories.map(function (cat) {
      return {
        key: cat.key,
        name: cat.name[lang()] || cat.name.fa,
        count: state.products.filter(function (p) { return (p.categoryKeys || [p.categoryKey]).indexOf(cat.key) !== -1; }).length
      };
    }));

    el.categories.innerHTML = items.map(function (cat) {
      var active = state.category === cat.key;
      return '' +
        '<button class="cat-chip' + (active ? ' is-active' : '') + '" type="button" ' +
          'data-store-cat="' + R.escapeHtml(cat.key) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          '<span>' + R.escapeHtml(cat.name) + '</span>' +
          '<span class="cat-chip__count">' + R.escapeHtml(R.formatNumber(cat.count)) + '</span>' +
        '</button>';
    }).join('');
  }

  function render() {
    if (!el.grid) return;

    if (state.error) {
      el.grid.innerHTML = '';
      if (el.loading) el.loading.hidden = true;
      if (el.empty) el.empty.hidden = true;
      if (el.error) el.error.hidden = false;
      if (el.count) el.count.textContent = '';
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
    renderCategories();
    render();
  }

  function setCategory(key) {
    state.category = key || 'all';
    syncUrl();
    renderAll();
    var active = $('[data-store-cat].is-active', el.categories);
    if (active && active.scrollIntoView) {
      active.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }

  function updateSearchClear() {
    if (el.clearSearch) el.clearSearch.hidden = !state.query;
  }

  function updateStats() {
    if (el.statProducts) el.statProducts.textContent = R.formatNumber(state.products.length);
    if (el.statCategories) el.statCategories.textContent = R.formatNumber(state.categories.length);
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
      fetch(CFG.files.imagesData + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
        return r.ok ? r.json() : { products: {} };
      }).catch(function () { return { products: {} }; })
    ]).then(function (data) {
      state.products = (data[0].products || []).slice();
      state.categories = (data[1].categories || []).slice().sort(function (a, b) { return a.order - b.order; });
      C.setImageManifest(data[2] || { products: {} });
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
  }

  function bind() {
    el.search = $('[data-store-search]');
    el.clearSearch = $('[data-store-search-clear]');
    el.sort = $('[data-store-sort]');
    el.categories = $('[data-store-categories]');
    el.grid = $('[data-store-grid]');
    el.count = $('[data-store-count]');
    el.empty = $('[data-store-empty]');
    el.error = $('[data-store-error]');
    el.loading = $('[data-store-loading]');
    el.results = $('[data-store-results]');
    el.statProducts = $('[data-store-stat-products]');
    el.statCategories = $('[data-store-stat-categories]');

    if (el.search) {
      el.search.value = state.query;
      el.search.addEventListener('input', function () {
        state.query = el.search.value.trim();
        updateSearchClear();
        syncUrl();
        render();
      });
    }

    if (el.clearSearch) {
      el.clearSearch.addEventListener('click', function () {
        state.query = '';
        if (el.search) { el.search.value = ''; el.search.focus(); }
        updateSearchClear();
        syncUrl();
        render();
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
      btn.addEventListener('click', function () {
        state.query = '';
        state.category = 'all';
        state.sort = 'featured';
        if (el.search) el.search.value = '';
        if (el.sort) el.sort.value = 'featured';
        updateSearchClear();
        syncUrl();
        renderAll();
      });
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
    updateSearchClear();
    updateTitle();
    if (el.sort) el.sort.value = state.sort;
    render();
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
