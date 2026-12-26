/*! Suede email sign-up v2
 *
 * A small card that invites a visitor to leave an email address for updates.
 * It never blocks anything: the page and every tool work whether or not the
 * visitor answers, and one press closes it.
 *
 *   <script src="/email-signup.js" defer
 *           data-site="strumly.suedeai.ai"
 *           data-name="Strumly"
 *           data-privacy="https://suedeai.org/privacy/"></script>
 *
 * When the card shows (once per visit, never as the page loads):
 *   - 8 seconds after the visitor first works a control (they are using a tool), or
 *   - after 15 seconds on the site, or
 *   - once they are a third of the way down a long page, or
 *   - when the pointer leaves the top of the window on a wide screen (about to leave).
 * It waits for a pause in typing (on a phone, until the keyboard is put away).
 * It does not show to someone who has signed up, is signed in (data-pass-if),
 * closed it in the last 14 days, or is on a sign-in, account or checkout page.
 * It does nothing inside a store app shell or a browser driven by a test.
 *
 * Options, all optional, as data- attributes on the script tag:
 *   data-site        name the address is logged under (default: the hostname)
 *   data-name        what the card calls the site (default: the hostname)
 *   data-title, data-body, data-cta   copy for the card
 *   data-privacy     URL of the privacy policy linked under the form
 *   data-after-use   seconds after the first use of a control (default 8)
 *   data-after-time  seconds on the site (default 15)
 *   data-rest-days   days it stays away after being closed (default 3)
 *   data-exit        "off": no card when the pointer heads out of the window
 *   data-auto        "off": never show by itself, only when asked (see below)
 *   data-skip        paths where it stays away, * as a wildcard.
 *                    Default: sign-in, sign-up, account and checkout pages.
 *   data-pass-if     names of localStorage keys or cookies, * as a wildcard, that
 *                    mean the visitor is signed in, e.g. "sb-*-auth-token*"
 *
 * To open it from the page: give a link or button the attribute
 * data-email-signup-open, or call window.suedeSignup.open().
 *
 * Inline forms (always visible, e.g. at the end of an article or as a free
 * download): any element with data-email-signup-inline becomes a form.
 *   <div data-email-signup-inline
 *        data-source="free-chapter"           (what this form is, logged with the address)
 *        data-title="Get the free chapter"
 *        data-body="Chapter one as a PDF, plus new chapters by email."
 *        data-cta="Send me the chapter"
 *        data-reward-url="/files/chapter-1.pdf"   (shown as a link once the address is saved)
 *        data-reward-label="Download chapter one"></div>
 * Elements added later are picked up too.
 */
(function () {
  "use strict";
  if (window.suedeSignup) return;
  // The same pages packaged as a store app (a Capacitor shell) are left alone.
  try {
    var shell = window.Capacitor;
    if (shell && typeof shell.isNativePlatform === "function" && shell.isNativePlatform()) return;
  } catch { /* not an app shell */ }
  // A browser driven by a program (a site's own browser tests) is left alone
  // too, so a card sliding in never gets between a test and the page.
  if (navigator.webdriver) return;

  var ENDPOINT = "https://mckgdwjimtvodxvxyjos.supabase.co/rest/v1/rpc/email_capture";
  // A publishable key: it can call the insert-only function and nothing else
  // on the signups table, which has no read or write policy at all.
  var KEY = "sb_publishable_JX7VoS-_mgN69fzuS7-Q1g_qBeDVB-N";
  var STATE_KEY = "suede:signup:v1"; // {s: "joined" | "closed", t: ISO date}; never the address
  var SEEN_KEY = "suede:signup:seen"; // this visit only
  var OLD_PASS_KEY = "suede:email-pass:v1"; // left by the earlier email gate: they already gave an address
  var TIMEOUT_MS = 8000;

  var cfg = (document.currentScript && document.currentScript.dataset) || {};
  var host = location.hostname.replace(/^www\./, "");
  var SITE = (cfg.site || host).toLowerCase();
  var NAME = cfg.name || host;
  var AUTO = cfg.auto !== "off";

  function seconds(value, fallback) {
    var n = parseFloat(value);
    return (isFinite(n) && n >= 0 ? n : fallback) * 1000;
  }
  var AFTER_USE = seconds(cfg.afterUse, 8);
  var AFTER_TIME = seconds(cfg.afterTime, 15);
  var REST_MS = seconds(cfg.restDays, 3) * 86400;
  var EXIT = cfg.exit !== "off";

  function globs(list) {
    return String(list || "")
      .split(",")
      .map(function (item) { return item.trim(); })
      .filter(Boolean)
      .map(function (item) {
        return new RegExp("^" + item.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$", "i");
      });
  }
  // Someone signing in, managing an account or paying is busy: stay away.
  var SKIP = globs(cfg.skip != null ? cfg.skip :
    "/sign-in*, /signin*, /sign-up*, /signup*, /login*, /log-in*, /register*, /join*, /auth/*, /account*, /checkout*, */login, */login/*");
  function skipped() {
    var here = location.pathname;
    return SKIP.some(function (pattern) { return pattern.test(here); });
  }

  var SIGNED_IN = globs(cfg.passIf);
  /** Signed in to the site's own accounts, which already hold an address. */
  function signedIn() {
    if (!SIGNED_IN.length) return false;
    var names = [];
    try {
      names = Object.keys(localStorage);
    } catch {
      // Storage is blocked: cookies are still worth a look.
    }
    document.cookie.split(";").forEach(function (pair) {
      names.push(pair.split("=")[0].trim());
    });
    return names.some(function (name) {
      return SIGNED_IN.some(function (pattern) { return pattern.test(name); });
    });
  }

  // ---- What the browser remembers ---------------------------------------------

  var memory = null; // used when storage is blocked: lasts for this page only
  function readState() {
    try {
      if (localStorage.getItem(OLD_PASS_KEY)) return { s: "joined" };
      var raw = localStorage.getItem(STATE_KEY);
      var state = raw ? JSON.parse(raw) : null;
      return state && typeof state === "object" ? state : memory;
    } catch {
      return memory;
    }
  }
  function writeState(s) {
    memory = { s: s, t: new Date().toISOString() };
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(memory));
    } catch {
      // Kept in memory above.
    }
  }
  function joined() {
    var state = readState();
    return !!state && state.s === "joined";
  }
  function resting() {
    var state = readState();
    if (!state || state.s !== "closed") return false;
    var since = Date.now() - Date.parse(state.t);
    return !(since >= REST_MS); // an unreadable date counts as resting
  }
  var seenHere = false;
  function seenThisVisit() {
    if (seenHere) return true;
    try {
      return !!sessionStorage.getItem(SEEN_KEY);
    } catch {
      return false;
    }
  }
  function markSeen() {
    seenHere = true;
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Kept in memory above.
    }
  }
  function tell(name) {
    try {
      window.dispatchEvent(new CustomEvent("emailsignup:" + name, { detail: { site: SITE } }));
    } catch {
      // CustomEvent missing: nothing depends on it here.
    }
  }

  // ---- The card -----------------------------------------------------------------

  var TYPOS = {
    "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gmail.co": "gmail.com",
    "gmail.con": "gmail.com", "gnail.com": "gmail.com", "gmal.com": "gmail.com",
    "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.con": "hotmail.com",
    "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.con": "yahoo.com",
    "outlok.com": "outlook.com", "outlook.con": "outlook.com", "icloud.con": "icloud.com", "iclould.com": "icloud.com"
  };
  function isEmail(value) {
    return value.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(value);
  }
  function suggestion(value) {
    var at = value.lastIndexOf("@");
    var fix = at > 0 ? TYPOS[value.slice(at + 1)] : null;
    return fix ? value.slice(0, at + 1) + fix : null;
  }

  var probe = null;
  /** Light or dark, to sit with the page behind it. */
  function pageIsDark() {
    // Any CSS colour (rgb, lab, oklch and the rest) read back as red, green,
    // blue and alpha by painting one pixel with it.
    function parts(color) {
      try {
        if (!probe) {
          var canvas = document.createElement("canvas");
          canvas.width = canvas.height = 1;
          probe = canvas.getContext("2d", { willReadFrequently: true });
        }
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = "rgba(0,0,0,0)"; // a colour the canvas cannot read then paints nothing
        probe.fillStyle = color;
        probe.fillRect(0, 0, 1, 1);
        var d = probe.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
      } catch {
        return null;
      }
    }
    function light(p) { return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255; }
    var nodes = [document.body, document.documentElement];
    for (var i = 0; i < nodes.length; i += 1) {
      var bg = nodes[i] && parts(getComputedStyle(nodes[i]).backgroundColor);
      if (!bg || bg[3] < 0.5) continue; // see-through: look behind it
      return light(bg) < 0.4;
    }
    // The background is painted some other way (an image, a wrapper): light
    // text means a dark page.
    var ink = document.body && parts(getComputedStyle(document.body).color);
    if (ink) return light(ink) > 0.6;
    return !!window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  }

  // A corner card on a wide screen, a sheet along the bottom edge on a phone.
  // No veil behind it: the page stays in reach the whole time.
  var CSS =
    ":host{all:initial;position:fixed;z-index:2147483000;right:16px;bottom:16px;width:380px;max-width:calc(100vw - 32px);display:none}" +
    ":host([open]){display:block}" +
    "*{box-sizing:border-box}" +
    ".card{position:relative;padding:20px;border-radius:16px;background:var(--bg);color:var(--fg);border:1px solid var(--line);box-shadow:0 16px 40px rgba(0,0,0,.28);font:15px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
    ".light{--bg:#fff;--fg:#17171a;--dim:#5c5c66;--line:#d9d9e0;--field:#fff;--btn:#17171a;--btnfg:#fff;--bad:#a3201a}" +
    ".dark{--bg:#1b1b20;--fg:#f3f3f5;--dim:#b3b3bd;--line:#3a3a44;--field:#121216;--btn:#f3f3f5;--btnfg:#17171a;--bad:#ff9d94}" +
    "h2{margin:0 44px 6px 0;font-size:18px;line-height:1.25;font-weight:650;color:var(--fg)}" +
    "p{margin:0}.lede{color:var(--dim)}" +
    ".x{position:absolute;top:4px;right:4px;width:44px;height:44px;padding:0;background:none;border:0;border-radius:10px;color:var(--dim);font:inherit;font-size:22px;line-height:1;cursor:pointer}" +
    ".x:hover{color:var(--fg)}" +
    ".line{display:flex;gap:8px;margin-top:14px}" +
    "input{flex:1;min-width:0;min-height:46px;padding:8px 12px;font:inherit;font-size:16px;color:var(--fg);background:var(--field);border:1px solid var(--line);border-radius:10px}" +
    "input[aria-invalid=true]{border-color:var(--bad)}" +
    "input:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid var(--fg);outline-offset:2px}" +
    ".go{flex:none;min-height:46px;padding:0 16px;font:inherit;font-weight:600;border-radius:10px;cursor:pointer;background:var(--btn);color:var(--btnfg);border:1px solid var(--btn)}" +
    ".go[disabled]{opacity:.6;cursor:progress}" +
    ".hint,.error{margin-top:8px;font-size:14px}.error{color:var(--bad)}" +
    ".hint button{padding:0;background:none;border:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer}" +
    ".foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px}" +
    ".note{font-size:12px;line-height:1.5;color:var(--dim)}.note a{color:inherit}" +
    ".later{flex:none;min-height:44px;padding:0 8px;background:none;border:0;border-radius:10px;color:var(--dim);font:inherit;font-size:14px;text-decoration:underline;cursor:pointer}" +
    ".done{margin-right:44px;font-weight:600;color:var(--fg)}" +
    ".sr,.hp{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
    "[hidden]{display:none!important}" +
    "@media (max-width:600px){:host{left:0;right:0;bottom:0;width:auto;max-width:none}.card{border-radius:16px 16px 0 0;border-width:1px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}.line{flex-wrap:wrap}.go{flex:1 1 100%}}" +
    "@media (prefers-reduced-motion:no-preference){:host([open]) .card{animation:in .22s ease-out}}" +
    "@keyframes in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}";

  var ui = null;
  var cardSource = "card";
  var isOpen = false;
  var busy = false;
  var hideTimer = 0;

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    for (var k in attrs || {}) node.setAttribute(k, attrs[k]);
    if (text != null) node.textContent = text;
    return node;
  }

  function build() {
    var hostEl = el("div", { "data-email-signup": "" });
    var root = hostEl.attachShadow({ mode: "open" });
    // A constructed sheet is allowed under a strict style-src; a <style> tag is not.
    try {
      var sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      root.adoptedStyleSheets = [sheet];
    } catch {
      root.appendChild(el("style", null, CSS));
    }

    var card = el("section", { class: "card", role: "region", "aria-label": "Email updates from " + NAME });
    var x = el("button", { class: "x", type: "button", "aria-label": "Close" }, "\u00d7");
    var title = el("h2", null, cfg.title || "Get new " + NAME + " tools by email");
    var lede = el("p", { class: "lede" }, cfg.body ||
      "A short email when a new tool or guide is ready. Free, and you can unsubscribe any time.");

    var form = el("form", { novalidate: "" });
    var label = el("label", { class: "sr", for: "suede-signup-email" }, "Email address");
    var line = el("div", { class: "line" });
    var input = el("input", {
      id: "suede-signup-email", type: "email", name: "email", autocomplete: "email", inputmode: "email",
      autocapitalize: "off", spellcheck: "false", placeholder: "you@example.com", required: "",
      "aria-describedby": "suede-signup-msg"
    });
    var go = el("button", { class: "go", type: "submit" }, cfg.cta || "Send me updates");
    // Left empty by people; filled in by form-stuffing bots.
    var hp = el("input", { class: "hp", type: "text", name: "company", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
    var msg = el("div", { id: "suede-signup-msg", "aria-live": "polite" });
    var error = el("p", { class: "error", hidden: "" });
    var hint = el("p", { class: "hint", hidden: "" });
    msg.appendChild(error);
    msg.appendChild(hint);
    line.appendChild(input);
    line.appendChild(go);
    form.appendChild(label);
    form.appendChild(line);
    form.appendChild(hp);
    form.appendChild(msg);

    var foot = el("div", { class: "foot" });
    var note = el("p", { class: "note" }, "No password, no account. ");
    if (cfg.privacy) {
      var link = el("a", { href: cfg.privacy, target: "_blank", rel: "noopener" }, "Privacy policy");
      note.appendChild(link);
    }
    var later = el("button", { class: "later", type: "button" }, "No thanks");
    foot.appendChild(note);
    foot.appendChild(later);

    var done = el("p", { class: "done", role: "status", hidden: "" }, "You're on the list. Thank you.");

    card.appendChild(x);
    card.appendChild(title);
    card.appendChild(lede);
    card.appendChild(form);
    card.appendChild(foot);
    card.appendChild(done);
    root.appendChild(card);

    function showError(text) {
      error.textContent = text;
      error.hidden = !text;
      if (text) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    function showHint(fix) {
      hint.textContent = "";
      hint.hidden = !fix;
      if (!fix) return;
      hint.appendChild(document.createTextNode("Did you mean "));
      var use = el("button", { type: "button" }, fix);
      use.addEventListener("click", function () {
        input.value = fix;
        showHint(null);
        input.focus();
      });
      hint.appendChild(use);
      hint.appendChild(document.createTextNode("?"));
    }

    input.addEventListener("input", function () {
      showError("");
      showHint(suggestion(input.value.trim().toLowerCase()));
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (busy) return;
      var email = input.value.trim().toLowerCase();
      if (!isEmail(email)) {
        showError("Enter a valid email address, like name@example.com.");
        input.focus();
        return;
      }
      busy = true;
      go.disabled = true;
      showError("");
      send(email, hp.value, cardSource).then(function (result) {
        busy = false;
        go.disabled = false;
        if (result === "ok") {
          writeState("joined");
          input.value = "";
          title.hidden = lede.hidden = form.hidden = foot.hidden = true;
          done.hidden = false;
          tell("joined");
          hideTimer = setTimeout(function () { close(false); }, 5000);
        } else if (result === "email") {
          showError("That address was not accepted. Check it, or use an inbox you read (throwaway addresses are not accepted).");
          input.focus();
        } else {
          showError("That did not save. Check your connection and try again.");
        }
      });
    });
    x.addEventListener("click", function () { close(true); });
    later.addEventListener("click", function () { close(true); });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        e.stopPropagation();
        close(true);
      }
    });

    return { host: hostEl, root: root, card: card, input: input, title: title, lede: lede, form: form, foot: foot, done: done, showError: showError, showHint: showHint };
  }

  /** `asked`: the visitor pressed something to open it, so it takes the focus. */
  function open(asked) {
    if (isOpen || !document.body) return;
    if (!ui) ui = build();
    clearTimeout(hideTimer);
    ui.title.hidden = ui.lede.hidden = ui.form.hidden = ui.foot.hidden = false;
    ui.done.hidden = true;
    ui.showError("");
    ui.showHint(null);
    ui.card.className = "card " + (pageIsDark() ? "dark" : "light");
    if (!ui.host.isConnected) document.body.appendChild(ui.host);
    ui.host.setAttribute("open", "");
    isOpen = true;
    markSeen();
    tell("shown");
    if (asked) ui.input.focus();
  }

  /** `declined`: the visitor closed it, so it rests for a while. */
  function close(declined) {
    if (!isOpen) return;
    clearTimeout(hideTimer);
    var hadFocus = ui.root.activeElement;
    ui.host.removeAttribute("open");
    isOpen = false;
    if (declined && !joined()) {
      writeState("closed");
      tell("closed");
    }
    // Focus was inside the card: hand it back to the page instead of losing it.
    if (hadFocus && document.body) {
      if (!document.body.hasAttribute("tabindex")) {
        document.body.setAttribute("tabindex", "-1");
        document.body.addEventListener("blur", function () { document.body.removeAttribute("tabindex"); }, { once: true });
      }
      document.body.focus({ preventScroll: true });
    }
  }

  // ---- Logging the address ------------------------------------------------------

  function referrerHost() {
    try {
      var h = new URL(document.referrer).hostname.toLowerCase();
      return h && h !== location.hostname ? h : null;
    } catch {
      return null;
    }
  }

  /** "ok" only when the address is held. */
  function send(email, trap, source) {
    var abort = typeof AbortController === "function" ? new AbortController() : null;
    var timer = abort && setTimeout(function () { abort.abort(); }, TIMEOUT_MS);
    var body = { p_email: email, p_site: SITE, p_path: location.pathname, p_referrer: referrerHost() };
    if (trap) body.p_hp = String(trap).slice(0, 200);
    if (source) body.p_source = String(source).toLowerCase().replace(/[^a-z0-9:._-]/g, "-").slice(0, 60);
    return fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY },
      body: JSON.stringify(body),
      signal: abort ? abort.signal : undefined,
      credentials: "omit",
      referrerPolicy: "no-referrer"
    })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && data.ok === true) return "ok";
        return data && data.reason === "email" ? "email" : "failed";
      })
      .catch(function () { return "failed"; })
      .then(function (result) {
        if (timer) clearTimeout(timer);
        return result;
      });
  }

  // ---- When to show it ----------------------------------------------------------

  var CONTROLS =
    'button, input:not([type="hidden"]), select, textarea, audio, video, canvas, ' +
    '[role="button"], [role="slider"], [role="switch"], [role="checkbox"], [role="radio"], [role="textbox"], [role="combobox"]';
  var FURNITURE = 'nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"], [data-email-signup]';
  var TYPING = 'input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, select, [contenteditable=""], [contenteditable="true"]';

  function wanted() {
    return AUTO && !isOpen && !seenThisVisit() && !joined() && !resting() && !signedIn() && !skipped();
  }

  var retry = 0;
  var useTimer = 0;
  function offer() {
    clearTimeout(retry);
    if (!wanted()) {
      // On a page it keeps away from: a later use, on another page, may ask again.
      if (skipped()) useTimer = 0;
      return;
    }
    // Not while they are typing somewhere, and not into a tab nobody is looking at.
    if (typing() || document.hidden) {
      retry = setTimeout(offer, 2000);
      return;
    }
    cardSource = "card";
    open(false);
  }

  var lastKey = 0;
  /** In the middle of typing. A cursor left resting in a search box is not. */
  function typing() {
    var active = document.activeElement;
    if (!active || !active.matches || !active.matches(TYPING)) return false;
    // On a phone the keyboard is up for as long as the field has the cursor,
    // and a sheet along the bottom edge would sit on top of it.
    if (window.matchMedia && matchMedia("(pointer: coarse)").matches) return true;
    return Date.now() - lastKey < 5000;
  }

  function onUse(e) {
    if (useTimer || !e.isTrusted) return;
    var target = e.target && e.target.nodeType === 1 ? e.target : null;
    var control = target && target.closest ? target.closest(CONTROLS) : null;
    if (!control || control.closest(FURNITURE)) return;
    useTimer = setTimeout(offer, AFTER_USE);
  }

  var scrolled = false;
  function onScroll() {
    if (scrolled) return;
    var page = document.documentElement;
    var tall = page.scrollHeight;
    var view = window.innerHeight;
    if (tall < view * 2) return; // a short page: reaching the middle says little
    if (window.scrollY + view >= tall * 0.35 + view * 0.65) {
      scrolled = true;
      offer();
    }
  }


  // ---- Inline forms -------------------------------------------------------------

  var INLINE_CSS =
    ":host{all:initial;display:block;margin:24px 0}" +
    "*{box-sizing:border-box}" +
    ".box{padding:20px;border-radius:16px;background:var(--bg);color:var(--fg);border:1px solid var(--line);font:15px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}" +
    ".light{--bg:#fff;--fg:#17171a;--dim:#5c5c66;--line:#d9d9e0;--field:#fff;--btn:#17171a;--btnfg:#fff;--bad:#a3201a}" +
    ".dark{--bg:#1b1b20;--fg:#f3f3f5;--dim:#b3b3bd;--line:#3a3a44;--field:#121216;--btn:#f3f3f5;--btnfg:#17171a;--bad:#ff9d94}" +
    "h2{margin:0 0 6px;font-size:19px;line-height:1.25;font-weight:650;color:var(--fg)}" +
    "p{margin:0}.lede{color:var(--dim)}" +
    ".line{display:flex;gap:8px;margin-top:14px}" +
    "input{flex:1;min-width:0;min-height:46px;padding:8px 12px;font:inherit;font-size:16px;color:var(--fg);background:var(--field);border:1px solid var(--line);border-radius:10px}" +
    "input[aria-invalid=true]{border-color:var(--bad)}" +
    "input:focus-visible,button:focus-visible,a:focus-visible{outline:2px solid var(--fg);outline-offset:2px}" +
    ".go{flex:none;min-height:46px;padding:0 16px;font:inherit;font-weight:600;border-radius:10px;cursor:pointer;background:var(--btn);color:var(--btnfg);border:1px solid var(--btn)}" +
    ".go[disabled]{opacity:.6;cursor:progress}" +
    ".hint,.error{margin-top:8px;font-size:14px}.error{color:var(--bad)}" +
    ".hint button{padding:0;background:none;border:0;color:inherit;font:inherit;text-decoration:underline;cursor:pointer}" +
    ".note{margin-top:10px;font-size:12px;line-height:1.5;color:var(--dim)}.note a{color:inherit}" +
    ".done{font-weight:600;color:var(--fg)}" +
    ".reward{display:inline-flex;align-items:center;min-height:46px;margin-top:12px;padding:0 16px;border-radius:10px;font-weight:600;text-decoration:none;background:var(--btn);color:var(--btnfg)}" +
    ".sr,.hp{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
    "[hidden]{display:none!important}" +
    "@media (max-width:600px){.line{flex-wrap:wrap}.go{flex:1 1 100%}}";

  var inlineCount = 0;
  function mountInline(spot) {
    if (spot.__suedeSignup) return;
    spot.__suedeSignup = true;
    inlineCount += 1;
    var d = spot.dataset || {};
    var id = "suede-inline-" + inlineCount;
    var root = spot.attachShadow ? spot.attachShadow({ mode: "open" }) : null;
    if (!root) return;
    try {
      var sheet = new CSSStyleSheet();
      sheet.replaceSync(INLINE_CSS);
      root.adoptedStyleSheets = [sheet];
    } catch {
      root.appendChild(el("style", null, INLINE_CSS));
    }
    var box = el("section", { class: "box " + (pageIsDark() ? "dark" : "light"), "aria-label": d.title || ("Email updates from " + NAME) });
    var title = el("h2", null, d.title || cfg.title || "Get new " + NAME + " tools by email");
    var lede = el("p", { class: "lede" }, d.body ||
      "A short email when something new is ready. Free, and you can unsubscribe any time.");
    var form = el("form", { novalidate: "" });
    var label = el("label", { class: "sr", for: id }, "Email address");
    var line = el("div", { class: "line" });
    var input = el("input", {
      id: id, type: "email", name: "email", autocomplete: "email", inputmode: "email",
      autocapitalize: "off", spellcheck: "false", placeholder: "you@example.com", required: "",
      "aria-describedby": id + "-msg"
    });
    var go = el("button", { class: "go", type: "submit" }, d.cta || cfg.cta || "Send me updates");
    var hp = el("input", { class: "hp", type: "text", name: "company", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
    var msg = el("div", { id: id + "-msg", "aria-live": "polite" });
    var error = el("p", { class: "error", hidden: "" });
    var hint = el("p", { class: "hint", hidden: "" });
    msg.appendChild(error);
    msg.appendChild(hint);
    line.appendChild(input);
    line.appendChild(go);
    form.appendChild(label);
    form.appendChild(line);
    form.appendChild(hp);
    form.appendChild(msg);
    var note = el("p", { class: "note" }, "No password, no account. Unsubscribe any time. ");
    if (cfg.privacy) note.appendChild(el("a", { href: cfg.privacy, target: "_blank", rel: "noopener" }, "Privacy policy"));
    var done = el("div", { role: "status", hidden: "" });
    done.appendChild(el("p", { class: "done" }, d.done || "You're on the list. Thank you."));
    var safeReward = null;
    if (d.rewardUrl) {
      try {
        var u = new URL(d.rewardUrl, location.href);
        if (u.protocol === "https:" || u.protocol === "http:") safeReward = u.href;
      } catch { /* no link */ }
    }
    if (safeReward) done.appendChild(el("a", { class: "reward", href: safeReward, target: "_blank", rel: "noopener" }, d.rewardLabel || "Download"));
    box.appendChild(title);
    box.appendChild(lede);
    box.appendChild(form);
    box.appendChild(note);
    box.appendChild(done);
    root.appendChild(box);

    function showError(text) {
      error.textContent = text;
      error.hidden = !text;
      if (text) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    function showHint(fix) {
      hint.textContent = "";
      hint.hidden = !fix;
      if (!fix) return;
      hint.appendChild(document.createTextNode("Did you mean "));
      var use = el("button", { type: "button" }, fix);
      use.addEventListener("click", function () { input.value = fix; showHint(null); input.focus(); });
      hint.appendChild(use);
      hint.appendChild(document.createTextNode("?"));
    }
    var sending = false;
    input.addEventListener("input", function () {
      showError("");
      showHint(suggestion(input.value.trim().toLowerCase()));
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (sending) return;
      var email = input.value.trim().toLowerCase();
      if (!isEmail(email)) {
        showError("Enter a valid email address, like name@example.com.");
        input.focus();
        return;
      }
      sending = true;
      go.disabled = true;
      showError("");
      send(email, hp.value, "inline:" + (d.source || "form")).then(function (result) {
        sending = false;
        go.disabled = false;
        if (result === "ok") {
          writeState("joined");
          input.value = "";
          title.hidden = lede.hidden = form.hidden = note.hidden = true;
          done.hidden = false;
          if (isOpen) close(false);
          tell("joined");
        } else if (result === "email") {
          showError("That address was not accepted. Check it, or use an inbox you read (throwaway addresses are not accepted).");
          input.focus();
        } else {
          showError("That did not save. Check your connection and try again.");
        }
      });
    });
  }
  function scanInline(scope) {
    if (!scope || !scope.querySelectorAll) return;
    if (scope.matches && scope.matches("[data-email-signup-inline]")) mountInline(scope);
    var spots = scope.querySelectorAll("[data-email-signup-inline]");
    for (var i = 0; i < spots.length; i += 1) mountInline(spots[i]);
  }
  function startInline() {
    scanInline(document);
    if (typeof MutationObserver === "function" && document.body) {
      new MutationObserver(function (changes) {
        for (var i = 0; i < changes.length; i += 1) {
          var added = changes[i].addedNodes;
          for (var j = 0; j < added.length; j += 1) if (added[j].nodeType === 1) scanInline(added[j]);
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startInline);
  else startInline();

  // ---- About to leave -----------------------------------------------------------

  var arrived = Date.now();
  function onLeave(e) {
    if (!EXIT || e.relatedTarget || e.clientY > 0) return;
    if (Date.now() - arrived < 4000) return;
    if (!window.matchMedia || !matchMedia("(pointer: fine)").matches) return;
    if (!wanted()) return;
    cardSource = "exit";
    open(false);
  }

  window.suedeSignup = {
    version: 2,
    open: function () { open(true); },
    close: function () { close(true); },
    joined: joined
  };

  // A link or button the page marks as the way in.
  document.addEventListener("click", function (e) {
    var target = e.target && e.target.nodeType === 1 ? e.target : null;
    var opener = target && target.closest ? target.closest("[data-email-signup-open]") : null;
    if (!opener) return;
    e.preventDefault();
    cardSource = "button";
    open(true);
  });

  if (AUTO) {
    window.addEventListener("pointerdown", onUse, { capture: true, passive: true });
    window.addEventListener("keydown", onUse, { capture: true, passive: true });
    window.addEventListener("keydown", function () { lastKey = Date.now(); }, { capture: true, passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("mouseout", onLeave, { passive: true });
    setTimeout(offer, AFTER_TIME);
  }
})();
