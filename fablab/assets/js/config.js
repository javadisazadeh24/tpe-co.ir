/* ==========================================================================
   RAVAND FabLab — central configuration
   Single source of truth for brand facts, contact details, paths and defaults.
   Edit this file only; every page and script reads from it.
   ========================================================================== */
(function () {
  'use strict';

  var script = document.currentScript;
  var src = script && script.src ? script.src : '';
  /* Resolve /fablab/ from this script's own URL, so the site works from the
     domain root, a GitHub Pages project path, or a local static server. */
  var base = src
    ? src.replace(/assets\/js\/config\.js(?:\?.*)?$/, '')
    : '/fablab/';
  var root = new URL('../', base).href;

  function clean(url) {
    return url.replace(/([^:]\/)\/+/g, '$1');
  }

  function currentLang() {
    var lang = document.documentElement && document.documentElement.getAttribute('lang');
    return ['fa', 'en', 'ar'].indexOf(lang) !== -1 ? lang : 'fa';
  }

  function localizedStore(lang) {
    var language = lang || currentLang();
    return clean(base + 'store/' + (language === 'fa' ? '' : language + '/'));
  }

  var config = {
    version: '1.1.0',
    base: clean(base),
    root: clean(root),

    brand: {
      fa: 'روند',
      en: 'RAVAND',
      latin: 'RAVAND FABLAB',
      name: {
        fa: 'فب‌لب صنایع خلاق روند',
        en: 'RAVAND Creative Industries FabLab',
        ar: 'مختبر روند للصناعات الإبداعية'
      },
      legalName: {
        fa: 'شرکت دانش‌بنیان توسعه پردازان الکترونیک فیدار پارس راویس',
        en: 'Tosee Pardazan Electronic Fidar Pars Ravis — Knowledge-Based Company',
        ar: 'شرکت توسعه پردازان الکترونیک فیدار پارس راویس المعرفية'
      },
      registration: '8566',
      /* Company facts (official):
         - the company was founded in 1399 / 2020;
         - the RAVAND brand launched in Shahrivar 1405 / August 2026;
         - the official broker designation arrived in 1405 / 2026 as an
           independent event, not as the company's founding date. */
      founded: '1399',
      foundedDisplay: { fa: '۱۳۹۹', en: '2020', ar: '٢٠٢٠' },
      fablabFounded: {
        fa: 'شهریور ۱۴۰۵',
        en: 'August 2026',
        ar: 'أغسطس ٢٠٢٦'
      },
      brokerageDesignation: {
        fa: '۱۴۰۵',
        en: '2026',
        ar: '٢٠٢٦'
      },
      tagline: {
        fa: 'هر ساختنی یک روند دارد',
        en: 'Every making has a Ravand.',
        ar: 'لكل صُنعٍ روند.'
      }
    },

    contact: {
      phoneDisplay: '+98 922 670 4205',
      phoneLocal: '09226704205',
      phoneIntl: '+989226704205',
      tel: 'tel:+989226704205',
      sms: 'sms:+989226704205',
      whatsapp: 'https://wa.me/989226704205',
      telegram: 'https://t.me/RAVAND_FabLab',
      email: 'usb.tpe.co@gmail.com',
      address: {
        fa: 'زاهدان، پارک علم و فناوری سیستان و بلوچستان، فب‌لب روند',
        en: 'Science and Technology Park of Sistan and Baluchestan, Zahedan, Iran — RAVAND FabLab',
        ar: 'حديقة العلوم والتكنولوجيا لسيستان وبلوشستان، زاهدان، إيران — مختبر روند'
      }
    },

    social: {
      instagram: 'https://instagram.com/Ravand_FabLab',
      linkedin: 'https://www.linkedin.com/company/tpe-co/',
      telegram: 'https://t.me/RAVAND_FabLab',
      website: 'https://tpe-co.ir/',
      projectRequest: 'https://tpe-co.ir/work-with-us.html#collaboration-form'
    },

    /* Order channels — the single extensible list used by the cart and the
       product inquiry buttons. Add a platform here only; no message text is
       ever duplicated. Bale is intentionally not present. */
    orderPlatforms: [
      {
        id: 'whatsapp',
        labelKey: 'common.whatsapp',
        ariaKey: 'a11y.whatsapp',
        icon: 'icon-whatsapp',
        checkoutKey: 'cart.checkoutWhatsapp',
        noteKey: 'cart.noteWhatsapp',
        href: function (message) {
          return config.contact.whatsapp + '?text=' + encodeURIComponent(message);
        }
      },
      {
        id: 'telegram',
        labelKey: 'common.telegram',
        ariaKey: 'a11y.telegram',
        icon: 'icon-telegram',
        checkoutKey: 'cart.checkoutTelegram',
        noteKey: 'cart.noteTelegram',
        href: function (message) {
          return config.contact.telegram + '?text=' + encodeURIComponent(message);
        }
      }
    ],
    defaultOrderPlatform: 'whatsapp',

    paths: {
      home: clean(base),
      store: clean(base + 'store/'),
      products: clean(base + 'store/products/'),
      assets: clean(base + 'assets/'),
      images: clean(base + 'assets/images/'),
      brand: clean(base + 'assets/brand/'),
      contact: clean(root + '#contact')
    },

    files: {
      logo: clean(base + 'assets/brand/ravand-logo.png'),
      brokerLogo: clean(base + 'assets/brand/broker-designation.png'),
      favicon: clean(base + 'assets/brand/favicon-64.png'),
      productsData: clean(base + 'assets/data/products.json'),
      categoriesData: clean(base + 'assets/data/categories.json'),
      collectionsData: clean(base + 'assets/data/collections.json'),
      imagesData: clean(base + 'assets/data/product-images.json'),
      siteMedia: clean(base + 'assets/data/site-media.json')
    },

    currency: {
      code: 'IRT',
      names: { fa: 'تومان', en: 'Toman', ar: 'تومان' },
      /* Product prices are stored as integers in Toman. */
      decimals: 0
    },

    langs: ['fa', 'en', 'ar'],
    defaultLang: 'fa',
    rtlLangs: ['fa', 'ar'],

    storage: {
      lang: 'ravand_lang_v1',
      cart: 'ravand_cart_v1'
    },

    locale: {
      fa: 'fa-IR',
      en: 'en-US',
      ar: 'ar-EG'
    },

    productImage: function (slug, file) {
      return clean(base + 'assets/images/products/' + slug + '/' + file);
    },

    storeUrl: localizedStore,

    productUrl: function (slug) {
      return clean(base + 'store/products/' + slug + '/');
    },

    localizedProductUrl: function (slug, lang) {
      var language = lang || currentLang();
      return clean(localizedStore(language) + 'products/' + slug + '/');
    },

    collectionUrl: function (key) {
      return key === 'partner' ? clean(base + 'store/?collection=partner') : clean(base + 'store/collections/' + key + '/');
    },

    localizedCollectionUrl: function (key, lang) {
      var store = localizedStore(lang);
      return key === 'partner' ? clean(store + '?collection=partner') : clean(store + 'collections/' + key + '/');
    }
  };

  window.RAVAND_CONFIG = Object.freeze(config);
})();
