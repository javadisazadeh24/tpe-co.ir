/* ==========================================================================
   RAVAND FabLab — shared page shell extractor
   Reads the hand-built landing page and reuses its icon sprite, header,
   mobile menu, cart drawer and footer on the store and product pages.
   Links are rewritten for each page depth so there is a single source of
   truth for the shell. Run from the repository root:
     node fablab/tools/build-store.js
     node fablab/tools/build-products.js
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');

const LANDING = path.resolve(__dirname, '..', 'index.html');

function readLanding() {
  return fs.readFileSync(LANDING, 'utf8');
}

function sliceBetween(html, startNeedle, endNeedle) {
  const start = html.indexOf(startNeedle);
  if (start === -1) throw new Error('Missing start marker: ' + startNeedle);
  const end = html.indexOf(endNeedle, start);
  if (end === -1) throw new Error('Missing end marker: ' + endNeedle);
  return html.slice(start, end + endNeedle.length);
}

function iconSprite(html) {
  return sliceBetween(html, '<svg width="0" height="0"', '</svg>');
}

function header(html) {
  return sliceBetween(html, '<header class="site-header"', '</header>');
}

function menuPanel(html) {
  return sliceBetween(html, '<div class="menu-panel"', '\n  </div>')
    .replace(/\n  <\/div>$/, '\n  </div>');
}

function cartDrawer(html) {
  return sliceBetween(html, '<div class="drawer-backdrop"', '</aside>');
}

function footer(html) {
  return sliceBetween(html, '<footer class="site-footer">', '</footer>');
}

/* Rewrite shell links for a page at `prefix` below /fablab/.
   prefix = '../'      store/index.html
   prefix = '../../../' store/products/{slug}/index.html
   storeHref = './' or '../../' */
function rewrite(html, prefix, storeHref) {
  let out = html;
  out = out.replace(/src="assets\//g, 'src="' + prefix + 'assets/');
  out = out.replace(/href="assets\//g, 'href="' + prefix + 'assets/');
  /* In-page anchors need the page prefix; SVG <use href="#icon-..."> must stay
     same-document or the icon never paints on store/product pages. */
  out = out.replace(/<a([^>]*?)href="#/g, '<a$1href="' + prefix + '#');
  out = out.replace(/href="store\/"/g, 'href="' + storeHref + '"');
  out = out.replace(/href="\.\/"/g, 'href="' + (prefix || './') + '"');
  out = out.replace(/url\(\.\.\/fonts\//g, 'url(' + prefix + 'assets/fonts/');
  return out;
}

function shell(options) {
  const html = readLanding();
  const prefix = options.prefix || '';
  const storeHref = options.storeHref || (prefix ? prefix + 'store/' : 'store/');
  const activeStore = options.activeStore !== false;

  let head = rewrite(header(html), prefix, storeHref);
  let menu = rewrite(menuPanel(html), prefix, storeHref);
  let drawer = rewrite(cartDrawer(html), prefix, storeHref);
  let foot = rewrite(footer(html), prefix, storeHref);

  if (activeStore) {
    head = head.replace(/(<a href="[^"]+"[^>]*data-i18n="nav\.store")/, '$1 aria-current="page"');
    menu = menu.replace(/(<a href="[^"]+"[^>]*data-menu-link><span>05<\/span>)/, '$1').replace(
      /(<a href="[^"]+"[^>]*data-menu-link)(><span>05<\/span>)/,
      '$1 aria-current="page"$2'
    );
  }

  return {
    sprite: iconSprite(html),
    header: head,
    menu: menu,
    drawer: drawer,
    footer: foot
  };
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonLd(value) {
  return JSON.stringify(value, null, 2).replace(/</g, '\\u003c');
}

module.exports = { shell, escapeHtml, jsonLd, readLanding };
