/* Tidy Nook: lightweight visit and outbound-click counter.
   No cookies, no identifiers, no third-party script file. Two numbers per page
   view and one for each Amazon click, held by a plain counter service. */
(function () {
  var NS = "tidynookstudio2026";
  var BASE = "https://abacus.jasoncameron.dev";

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

  hit("site");
  hit(pageKey());

  document.addEventListener(
    "click",
    function (ev) {
      var node = ev.target;
      var link = node && node.closest ? node.closest('a[href*="amazon."]') : null;
      if (!link) return;
      hit("amazon-click");
      hit("amazon-click-" + pageKey());
    },
    true
  );
})();
