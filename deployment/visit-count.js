// Counts visits to skills.suedeai.ai with Vercel Web Analytics, plus one event
// when a button copies a Suede install command. The skills build adds this file
// to its pages (scripts/visit-count.mjs). suedeai.directory never loads it.
//
// - Runs on the live host only, so previews and local builds send nothing.
// - Stays off for Do Not Track and Global Privacy Control.
// - A visit sends the page address and the five campaign tags, no other query.
// - A copy sends the page path and the pack's name, never the copied text.
// - Both name the referring site, never the page there or its query.
(function () {
  var nav = navigator;
  if (location.hostname !== "skills.suedeai.ai" || nav.globalPrivacyControl ||
      nav.doNotTrack === "1" || window.doNotTrack === "1") return;

  // Vercel's script sends document.referrer as it finds it, and beforeSend cannot
  // change that. Leave it the referring site and drop the page and query.
  var from = "";
  try {
    var referrer = new URL(document.referrer);
    if (referrer.host) from = referrer.protocol + "//" + referrer.host + "/";
  } catch (error) { /* no referrer */ }
  Object.defineProperty(document, "referrer", { configurable: true, get: function () { return from; } });

  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va("beforeSend", function (event) {
    var url = new URL(event.url);
    // An email address typed into the path is not a page, so it is not counted.
    if (/@|%(25)*40/i.test(url.pathname)) return null;
    // A tag stays only while it is one plain token. An address or a sentence is dropped.
    var kept = new URLSearchParams();
    if (event.type === "pageview") ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(function (tag) {
      var value = url.searchParams.get(tag) || "";
      if (/^[\w.-]{1,64}$/.test(value)) kept.set(tag, value);
    });
    url.search = kept;
    url.hash = "";
    return Object.assign({}, event, { url: url.href });
  });

  var loader = document.createElement("script");
  loader.defer = true;
  loader.src = "/_vercel/insights/script.js";
  document.head.appendChild(loader);

  // The only commands counted. Anything else a button copies is ignored.
  function packIn(text) {
    var plugin = /\bplugin (?:install|add) (suede-(?:skills|marketing|code|agent-workflows))@suede\b/.exec(text);
    if (plugin) return plugin[1];
    return /\bnpx skills add JasonColapietro\/suede-creator-skills\b(?!.*--skill)|\bsuede-skills install\b|\bsuede-creator-skills\/install\.sh\b/.test(text)
      ? "suede-skills" : "";
  }

  // Every copy button on the site ends in clipboard.writeText. The copy itself
  // is untouched: same call, same promise, and a failed copy counts nothing.
  var clipboard = nav.clipboard;
  if (!clipboard || !clipboard.writeText) return;
  var write = clipboard.writeText;
  clipboard.writeText = function (text) {
    var done = write.apply(clipboard, arguments);
    var pack = packIn(String(text));
    if (pack) done.then(function () { window.va("event", { name: "install_command_copied", data: { pack: pack } }); }, function () {});
    return done;
  };
})();
