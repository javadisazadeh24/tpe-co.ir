/* ==========================================================================
   RAVAND FabLab — dimension formatter (single source of truth)
   The source workbook records dimensions in centimetres as compact strings
   such as «پایه: 11*15*4 ارتفاع:20». This module renders them cleanly in all
   three interface languages without changing any number or doing any unit
   conversion. Used by product.js in the browser and build-products.js in
   Node, so generated HTML and runtime HTML can never drift apart.
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RAVAND_DIMENSIONS = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var LABELS = [
    { key: 'base', re: /^(ابعاد پايه|ابعاد پایه|پایه|base|القاعدة|قاعدة)$/i },
    { key: 'height', re: /^(ارتفاع|height|الارتفاع)$/i },
    { key: 'diameter', re: /^(قطر|diameter|القطر)$/i },
    { key: 'stick', re: /^(طول چوب|stick length|طول العود)$/i },
    { key: 'frame', re: /^(ابعاد قاب|frame dimensions|أبعاد الإطار)$/i },
    { key: 'paper', re: /^(هولدر برگه|paper holder|حامل الورق)$/i },
    { key: 'pen', re: /^(هولدر خودکار|pen holder|حامل القلم)$/i }
  ];

  var NAMES = {
    fa: { base: 'ابعاد پایه', height: 'ارتفاع', diameter: 'قطر', stick: 'طول چوب', frame: 'ابعاد قاب', paper: 'هولدر برگه', pen: 'هولدر خودکار', unit: 'سانتی\u200cmتر', sep: '؛ ' },
    en: { base: 'Base', height: 'Height', diameter: 'Diameter', stick: 'Stick length', frame: 'Frame dimensions', paper: 'Paper holder', pen: 'Pen holder', unit: 'cm', sep: '; ' },
    ar: { base: 'القاعدة', height: 'الارتفاع', diameter: 'القطر', stick: 'طول العود', frame: 'أبعاد الإطار', paper: 'حامل الورق', pen: 'حامل القلم', unit: 'سم', sep: '؛ ' }
  };

  var DIGITS = {
    fa: ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'],
    en: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
    ar: ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']
  };

  var UNIT_RE = /(سانتی[\s\u200c]?متر|سانتیمتر|\bcm\b|سم)(?=\s|$|;|؛)/gi;
  var LABEL_SPLIT_RE = new RegExp('(' +
    LABELS.map(function (l) { return l.re.source.replace(/^\^|\$$/g, ''); }).join('|') +
    '|[;؛])', 'gi');

  function labelOf(token) {
    for (var i = 0; i < LABELS.length; i++) {
      if (LABELS[i].re.test(token)) return LABELS[i].key;
    }
    return null;
  }

  function localizeDigits(value, lang) {
    var table = DIGITS[lang] || DIGITS.en;
    return String(value).replace(/[0-9]/g, function (d) { return table[Number(d)]; });
  }

  function formatValue(raw, lang) {
    var value = String(raw || '')
      .replace(UNIT_RE, ' ')
      .replace(/\*/g, ' × ')
      .replace(/\s+/g, ' ')
      .replace(/^[:\s]+|[:\s]+$/g, '')
      .trim();
    if (!/[0-9]/.test(value)) return '';
    var names = NAMES[lang] || NAMES.en;
    return localizeDigits(value.replace(/~DIA~/g, names.diameter), lang) + ' ' + names.unit;
  }

  function format(value, lang) {
    if (!value || typeof value !== 'string') return '';
    if (lang !== 'fa' && lang !== 'en' && lang !== 'ar') lang = 'fa';
    var names = NAMES[lang];
    /* «3*قطر8» belongs to one base measurement: keep the diameter word inside
       that value instead of splitting it into a second, numberless segment. */
    value = value.replace(/\*\s*(قطر|diameter|القطر)\s*/gi, ' × ~DIA~ ');
    var segments = [];
    var current = { label: null, value: '' };

    function flush() {
      var text = formatValue(current.value, lang);
      if (text) segments.push((current.label ? names[current.label] + ': ' : '') + text);
      current = { label: null, value: '' };
    }

    value.split(LABEL_SPLIT_RE).forEach(function (part) {
      if (!part) return;
      var token = part.trim();
      if (!token) return;
      if (token === ';' || token === '؛') { flush(); return; }
      var label = labelOf(token);
      if (label) {
        flush();
        current.label = label;
        return;
      }
      token = token.replace(/^[:\s]+|[:\s]+$/g, '').replace(/\*/g, ' × ');
      if (!token) return;
      current.value += (current.value ? ' ' : '') + token;
    });
    flush();
    return segments.join(names.sep);
  }

  return { format: format, names: NAMES };
});
