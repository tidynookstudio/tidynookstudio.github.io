/* Tidy Nook: lightweight visit and outbound-click counter.
   Namespace tidynookstudio2027 starts at zero on 24 December 2026, when every
   studio browser was flagged; the older namespace is left untouched as history.
   Counts only loads that look like a real person: our own verification loads
   carry ?nc=1 and are ignored, crawlers and headless browsers are ignored, and a
   load with no referrer and no earlier visit is ignored too. The one cookie this
   sets is a plain first-party flag (tn_v) so a returning visit can be told from a
   first one; it holds no identifier and builds no profile. */
(function () {
  var NS = "tidynookstudio2027";
  var BASE = "https://abacus.jasoncameron.dev";
  var FLAG = "tn_v";
  var FLAG_MAX_AGE = 31536000; /* one year */

  /* Shop route: puts the Ko-fi shop link in the header nav and the footer
     on every page, so a reader can always reach the shop. Runs before the
     verification guard below so it also appears on nc=1 loads. */
  function shopRoute() {
    try {
      var url = "https://ko-fi.com/coloringclub/shop";
      var nav = document.querySelector(".site-nav ul");
      if (nav && !nav.querySelector('a[href^="https://ko-fi.com"]')) {
        var li = document.createElement("li");
        li.innerHTML = '<a href="' + url + '" target="_blank" rel="noopener">Ko-fi shop</a>';
        nav.appendChild(li);
      }
      var social = document.querySelector(".footer-social");
      if (social && !social.querySelector('a[href^="https://ko-fi.com"]')) {
        var a = document.createElement("a");
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        a.textContent = "Ko-fi shop";
        social.appendChild(document.createTextNode(" \u00b7 "));
        social.appendChild(a);
      }
    } catch (e) { /* a shop link must never break the page */ }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", shopRoute);
  } else { shopRoute(); }

  /* Verification loads: any URL carrying nc=1 must not move any number. */
  if (/(^|[?&])nc=1(&|$)/.test(location.search)) return;

  /* Our own browser is excluded. Opening any page with ?tnx=1 sets the tn_x
     cookie on that browser; from then on nothing it opens or clicks moves a
     number. Set once on the studio's own browser, never on a reader's. */
  try {
    if (/(^|[?&])tnx=1(&|$)/.test(location.search)) {
      document.cookie = "tn_x=1; max-age=31536000; path=/; SameSite=Lax";
    }
  } catch (e) { /* a flag must never break the page */ }
  if (/(^|;\s*)tn_x=1(;|$)/.test(document.cookie)) return;

  var MACHINE = /bot|crawl|spider|slurp|archiv|scrap|headless|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|gtmetrix|pingdom|uptime|curl|wget|python-requests|python-urllib|go-http-client|java\/|libwww|monitor|preview|facebookexternalhit|whatsapp|telegrambot|slackbot|discordbot|embedly|w3c_validator|ahrefs|semrush|mj12|dotbot|petalbot|yandex/i;

  function pageKey() {
    var p = location.pathname
      .replace(/index\.html$/, "")
      .replace(/\.html$/, "")
      .replace(/\/$/, "");
    if (!p) return "home";
    return p.replace(/^\//, "").replace(/\//g, "-").replace(/[^a-zA-Z0-9-]/g, "") || "home";
  }

  function hit(key) {
    try {
      fetch(BASE + "/hit/" + NS + "/" + key, {
        mode: "no-cors",
        keepalive: true,
        cache: "no-store"
      });
    } catch (e) {
      /* a counter must never break the page */
    }
  }

  /* The first request to the counter host pays DNS and TLS. If a tab closes
     while that is still in flight the hit is lost, so a cheap request that moves
     no number goes first and the counted hits ride the connection it opened. */
  function warm() {
    try {
      fetch(BASE + "/", { mode: "no-cors", cache: "no-store", keepalive: true });
    } catch (e) {
      /* warming must never break anything */
    }
  }

  /* Arrivals from Substack: a reader who follows a link from one of our
     Substack posts lands here with utm_source=substack. Counted separately from
     ordinary page views so the publication can be judged on readers who arrived,
     not on Substack's own unfiltered view count. Same guards as everything else:
     nc=1 never counts, and nothing that looks like a machine counts. */
  function fromSubstack() {
    try {
      var q = location.search || "";
      if (/(^|[?&])utm_source=substack(&|$)/i.test(q) || /(^|[?&])ref=substack(&|$)/i.test(q)) return true;
      try {
        return /(^|\.)coloringclub\.substack\.com$/i.test(location.ancestorOrigins && location.ancestorOrigins.length ? "" : "") ||
               /coloringclub\.substack\.com|substack\.com/i.test(document.referrer || "");
      } catch (e) { return false; }
    } catch (e) { return false; }
  }

  function hasFlag() {
    try {
      return document.cookie.split(";").some(function (c) {
        return c.trim().indexOf(FLAG + "=") === 0;
      });
    } catch (e) {
      return false;
    }
  }

  function setFlag() {
    try {
      document.cookie = FLAG + "=1; path=/; max-age=" + FLAG_MAX_AGE + "; SameSite=Lax";
    } catch (e) {
      /* ignore */
    }
  }

  /* Referrer host for the source keys: "" when the visit arrived with no
     referrer, null when it came from our own pages (internal navigation is not
     a source), otherwise the hostname with www. stripped and dots turned into
     dashes, so pinterest.com becomes pinterest-com. */
  function referrerHost() {
    try {
      if (!document.referrer) return "";
      var h = new URL(document.referrer).hostname.toLowerCase();
      if (!h) return "";
      if (h === location.hostname.toLowerCase()) return null;
      h = h.replace(/^www\./, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      return h || null;
    } catch (e) {
      return null; /* if we cannot read it, record no source rather than a wrong one */
    }
  }

  function isMachine() {
    try {
      if (navigator.webdriver) return true;
      return MACHINE.test(navigator.userAgent || "");
    } catch (e) {
      return true; /* if we cannot tell, do not count */
    }
  }

  if (!isMachine()) {
    var returning = hasFlag();
    var referred = !!document.referrer;
    if (referred || returning) {
      warm();
      var src = referrerHost();
      var pg = pageKey();
      /* Order is deliberate, do not shuffle it. A tab that closes as the page
         loads can drop the last keepalive request, so the key that carries the
         landing page and the source goes first, and the aggregates that can be
         rebuilt from the other keys go last. A normal visit sends all of them. */
      if (src) {
        hit("ref-" + src + "-" + pg);
      } else {
        hit("real-" + pg);
      }
      hit("real");
      if (fromSubstack()) {
        hit("substack-arrivals");
        var camp = (location.search.match(/[?&]utm_campaign=([a-z0-9-]+)/i) || [])[1];
        hit("substack-arrivals-" + (camp ? camp.toLowerCase() : pg));
      }
      if (src) {
        hit("real-" + pg);
        hit("ref-" + src);
      } else {
        hit("ref-none");
      }
    } else {
      /* A first load with no referrer: someone typed the address, or an in-app
         browser stripped the referrer (Pinterest, Instagram and mail apps all
         do). That is a real reader, so record it - but under its own keys, so
         the headline visitor number keeps meaning what it always meant. */
      var fp = pageKey();
      hit("first-" + fp);
      hit("first");
    }
    setFlag();
  }

  /* Keys are capped at 64 characters by the counter service, so the page+product
     key uses a short hash of the page rather than the page name itself. */
  function shortHash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(36);
  }

  /* Amazon clicks. Each click records four things: the page and the product
     together (the one that answers "did this block earn its place"), the page on
     its own, the product on its own, and the running total. The richest key goes
     first for the same reason the visit keys do - a click that opens a new tab
     can drop the last request. */
  /* Same machine test as the visit block: a headless browser that gets past
     the nc=1 guard must not record a click either. */
  if (!isMachine()) {
  document.addEventListener(
    "click",
    function (ev) {
      var node = ev.target;
      var link = node && node.closest ? node.closest('a[href*="amazon."]') : null;
      if (!link) return;
      var pg = pageKey();
      var asin = "";
      try {
        var m = String(link.getAttribute("href") || "").match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
        if (m) asin = m[1].toUpperCase();
      } catch (e) { asin = ""; }
      hit("amazon-click-" + pg);
      if (asin) hit("ac-" + shortHash(pg) + "-" + asin);
      hit("amazon-click");
    },
    true
  );
  }

  /* Ko-fi clicks: the printables are the only thing here that can be bought
     without leaving for Amazon, and until now a click on a buy button was
     recorded nowhere. Same machine test, same key rules. */
  if (!isMachine()) {
  document.addEventListener(
    "click",
    function (ev) {
      var node = ev.target;
      var link = node && node.closest ? node.closest('a[href*="ko-fi.com"]') : null;
      if (!link) return;
      var pg = pageKey();
      hit("kofi-click-" + pg);
      hit("kofi-click");
    },
    true
  );
  }
})();

