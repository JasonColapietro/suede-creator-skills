// Counts visits to skills.suedeai.ai with Vercel Web Analytics, plus one event
// when a button copies a Suede install command. The skills build adds this file
// to its pages (scripts/visit-count.mjs). suedeai.directory never loads it.
//
// - Runs on the live host only, so previews and local builds send nothing.
// - Stays off for Do Not Track and Global Privacy Control.
// - A visit sends the page address and any utm_ campaign tags, no other query.
// - A copy sends the page path and the pack's name, never the copied text.
(function () {
  var nav = navigator;
  if (location.hostname !== "skills.suedeai.ai" || nav.globalPrivacyControl ||
      nav.doNotTrack === "1" || window.doNotTrack === "1") return;

  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va("beforeSend", function (event) {
    var url = new URL(event.url);
    url.hash = "";
    Array.from(url.searchParams.keys()).forEach(function (key) {
      if (event.type !== "pageview" || key.indexOf("utm_") !== 0) url.searchParams.delete(key);
    });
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
