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

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const LANDING = path.resolve(__dirname, '..', 'index.html');
const FABLAB = path.resolve(__dirname, '..');
const assetVersionCache = Object.create(null);

/* Content-based cache-busting for store CSS/JS so a stale cached i18n.js or
   stylesheet can never leave newly built markup showing raw translation keys. */
function assetVersion(relativePath) {
  if (assetVersionCache[relativePath]) return assetVersionCache[relativePath];
  try {
    const version = crypto.createHash('sha1')
      .update(fs.readFileSync(path.join(FABLAB, relativePath)))
      .digest('hex')
      .slice(0, 10);
    assetVersionCache[relativePath] = version;
    return version;
  } catch (e) {
    return '';
  }
}

function versionAssets(html) {
  return String(html).replace(/(\b(?:src|href)=")([^"]*?assets\/((?:css|js)\/[^"?#]+))(?:\?[^"]*)?"/g, function (match, attr, url, relative) {
    const version = assetVersion('assets/' + relative);
    return attr + url + (version ? '?v=' + version : '') + '"';
  });
}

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
  let out = sliceBetween(html, '<div class="drawer-backdrop"', '</aside>');
  /* Store-facing drawer: keep a compact phone / WhatsApp / project-request
     contact path inside the request preview without touching the shared
     landing-page source in fablab/index.html. */
  const contact = [
    '        <div class="cart-drawer__contact">',
    '          <p class="cart-drawer__contact-title" data-i18n="contact.customTitle">سفارشی‌سازی یا نمونه‌سازی می‌خواهید؟</p>',
    '          <p class="cart-drawer__contact-links">',
    '            <a href="tel:+989226704205" data-call aria-label="تماس تلفنی" data-i18n-aria-label="a11y.call"><svg aria-hidden="true"><use href="#icon-phone"></use></svg><span data-i18n="common.call">تماس تلفنی</span></a>',
    '            <a href="https://wa.me/989226704205" data-whatsapp target="_blank" rel="noopener" aria-label="واتساپ" data-i18n-aria-label="a11y.whatsapp"><svg aria-hidden="true"><use href="#icon-whatsapp"></use></svg><span data-i18n="common.whatsapp">واتساپ</span></a>',
    '            <a href="https://tpe-co.ir/work-with-us.html#collaboration-form" data-project-request target="_blank" rel="noopener"><span data-i18n="contact.projectLinkShort">ثبت درخواست پروژه</span><svg aria-hidden="true"><use href="#icon-arrow"></use></svg></a>',
    '          </p>',
    '        </div>'
  ].join('\n');
  out = out.replace(
    '        <p class="cart-confirmation" data-cart-confirmation hidden></p>',
    '        <p class="cart-confirmation" data-cart-confirmation hidden></p>\n' + contact
  );
  return out;
}

function footer(html) {
  let out = sliceBetween(html, '<footer class="site-footer">', '</footer>');
  const phoneLink = '<a class="footer-contact-link" href="tel:+989226704205" data-call aria-label="تماس تلفنی" data-i18n-aria-label="a11y.call"><svg aria-hidden="true"><use href="#icon-phone"></use></svg><span dir="ltr">+98 922 670 4205</span></a>';
  const projectLink = '\n            <a class="footer-contact-link" href="https://tpe-co.ir/work-with-us.html#collaboration-form" data-project-request target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#icon-website"></use></svg><span data-i18n="contact.projectLinkShort">ثبت درخواست پروژه</span></a>';
  if (out.includes(phoneLink)) out = out.replace(phoneLink, phoneLink + projectLink);
  return out;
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

module.exports = { shell, escapeHtml, jsonLd, readLanding, versionAssets };
