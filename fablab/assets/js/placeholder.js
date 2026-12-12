/* ==========================================================================
   RAVAND FabLab — branded media placeholder (shared browser / build helper)
   One markup source for empty or failed media frames. Uses the real RAVAND
   logo, the forest/khaki palette and the same orbital geometry as the hero —
   never a stock image, random photo, default icon or misleading play button.
   ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RAVAND_PLACEHOLDER = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function markup(options) {
    var o = options || {};
    var logo = o.logo || 'assets/brand/ravand-logo.png';
    var className = o.className ? ' ' + o.className : '';
    var label = o.label || 'روند';
    var labelKey = o.labelKey || 'brand.mark';
    return '' +
      '<div class="ravand-placeholder' + escapeHtml(className) + '" aria-hidden="true">' +
        '<span class="ravand-placeholder__grid"></span>' +
        '<span class="ravand-placeholder__orbit"></span>' +
        '<img class="ravand-placeholder__logo" src="' + escapeHtml(logo) + '" alt="" loading="lazy" decoding="async">' +
        '<span class="ravand-placeholder__word" data-i18n="' + escapeHtml(labelKey) + '">' + escapeHtml(label) + '</span>' +
        '<span class="ravand-placeholder__rule"></span>' +
      '</div>';
  }

  return { markup: markup };
});
