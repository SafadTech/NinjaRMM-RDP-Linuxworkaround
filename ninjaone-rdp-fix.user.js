// ==UserScript==
// @name         NinjaOne Cloud RDP -> .rdp (Linux fix)
// @namespace    local.ninjaone.rdp.fix
// @version      1.1
// @description  NinjaOne's Cloud RDP launches via window.open('rdp://...'), which browsers reject as an invalid URL on Linux. This patches the PAGE's real window.open (via unsafeWindow, so it works on Firefox/Violentmonkey) and saves a proper .rdp file you can open in Remmina / FreeRDP instead.
// @match        https://*.rmmservice.com/*
// @match        https://*.ninjarmm.com/*
// @run-at       document-start
// @grant        unsafeWindow
// ==/UserScript==

(function () {
  'use strict';

  // unsafeWindow is the PAGE's real window. On Firefox/Violentmonkey a plain
  // `window.open = ...` only patches the userscript's isolated copy, so the
  // page keeps calling the original. Patching unsafeWindow fixes that.
  const page = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
  const nativeOpen = page.open;

  // Convert NinjaOne's "rdp://key=value&key=value..." string into the
  // line-based "key:value" format that a real .rdp file uses.
  function toRdpFile(rdpUrl) {
    const payload = rdpUrl.slice('rdp://'.length);

    const lines = payload.split('&').map(function (part) {
      const eq = part.indexOf('=');
      if (eq === -1) return part;

      let key = part.slice(0, eq);
      let val = part.slice(eq + 1);

      // NinjaOne percent-encodes spaces (e.g. "full%20address"); decode each
      // side defensively so a bad % sequence can't break the whole thing.
      try { key = decodeURIComponent(key); } catch (e) {}
      try { val = decodeURIComponent(val); } catch (e) {}

      // The value already carries its RDP type prefix (s: or i:),
      // so "full address" + "s:host" -> "full address:s:host".
      return key + ':' + val;
    });

    return lines.join('\r\n') + '\r\n'; // .rdp files use CRLF
  }

  // Build and download the .rdp file using the PAGE's own constructors,
  // so the resulting objects/elements live in the page realm.
  function saveRdp(contents) {
    const blob = new page.Blob([contents], { type: 'application/x-rdp' });
    const href = page.URL.createObjectURL(blob);

    const a = page.document.createElement('a');
    a.href = href;
    a.download = 'ninjaone-session.rdp';
    page.document.documentElement.appendChild(a);
    a.click();

    page.setTimeout(function () {
      page.URL.revokeObjectURL(href);
      a.remove();
    }, 2000);
  }

  page.open = function (url) {
    if (typeof url === 'string' && url.toLowerCase().startsWith('rdp://')) {
      try {
        saveRdp(toRdpFile(url));
        console.info('[NinjaRDP fix] Saved ninjaone-session.rdp - open it in Remmina / FreeRDP.');
        return null;
      } catch (err) {
        console.error('[NinjaRDP fix] Could not convert rdp:// URL, falling back:', err);
      }
    }
    return nativeOpen.apply(page, arguments);
  };

  console.info('[NinjaRDP fix] page.open patched via unsafeWindow - rdp:// hand-offs will be saved as a .rdp file.');
})();
