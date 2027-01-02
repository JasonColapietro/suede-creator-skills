// Browser checks for the new skills. Writes out/results.json and pictures.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as pw from "playwright";
const only = process.argv[2];
const S = "skills/";
const read = (f) => fs.readFileSync(S + f, "utf8");
const blocks = (f, lang) => [...read(f).matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);
const results = [];
const engine = only;
const note = (test, pass, got) => { results.push({ engine, test, pass, got }); console.log(pass ? "ok  " : "FAIL", engine, test, JSON.stringify(got)); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync("out", { recursive: true });
const browser = await pw[engine].launch();
const attempt = async (name, run) => { try { await run(); } catch (e) { note(name, false, String(e).slice(0, 300)); } };
const fresh = async (html, options = {}) => { const c = await browser.newContext({ viewport: { width: 800, height: 600 }, ...options }); const p = await c.newPage(); p.errors = []; p.on("pageerror", (e) => p.errors.push(String(e))); if (html) await p.setContent(html); return p; };

// ---- the sheet
const sheetCss = blocks("suede-animation-tools/references/gestures.md", "css")[0];
const sheetJs = blocks("suede-animation-tools/references/gestures.md", "js")[0].replace("export function", "window.pullToClose = function");
const sheetPage = async (options) => {
  const p = await fresh(`<meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}.sheet{position:fixed;left:0;right:0;bottom:0;height:400px;background:#eee}.sheet-handle{height:150px;background:#999}${sheetCss}</style><div class="sheet" id="s"><div class="sheet-handle" id="h"></div></div>`, options);
  await p.addScriptTag({ content: sheetJs });
  await p.evaluate(() => { window.shutCount = 0; window.moves = []; pullToClose(s, h, { onClose: () => shutCount++, onMove: (n) => moves.push(n) }); });
  p.y = () => p.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(s).transform).m42);
  p.shut = () => p.evaluate(() => shutCount);
  return p;
};
const drag = async (p, steps) => { await p.mouse.move(400, 230); await p.mouse.down(); for (const [dy, ms] of steps) { await p.mouse.move(400, 230 + dy); await wait(ms); } };
await attempt("sheet: slow short pull returns", async () => { const p = await sheetPage(); await drag(p, [[10, 40], [20, 40], [30, 40], [40, 40], [50, 120]]); const held = await p.y(); await p.mouse.up(); await wait(400); note("sheet: slow short pull returns", held === 42 && await p.y() === 0 && await p.shut() === 0, { held, end: await p.y(), closed: await p.shut() }); });
await attempt("sheet: quick flick closes", async () => { const p = await sheetPage(); await drag(p, [[20, 8], [50, 8], [85, 8]]); await p.mouse.up(); await wait(500); note("sheet: quick flick closes", await p.shut() === 1 && await p.y() === 400 && await p.evaluate(() => s.inert), { end: await p.y(), closed: await p.shut() }); });
await attempt("sheet: button in handle", async () => { const p = await sheetPage(); await p.evaluate(() => { h.innerHTML = '<button id=x style="margin:20px">x</button>'; x.onclick = () => window.hits = (window.hits ?? 0) + 1; }); await p.click('#x'); note("sheet: a button in the handle still works", await p.evaluate(() => window.hits === 1 && closed === 0 || window.hits === 1), await p.evaluate(() => window.hits)); });
await attempt("sheet: far then back returns", async () => { const p = await sheetPage(); await drag(p, [[100, 16], [250, 16], [300, 30], [280, 16], [255, 16], [225, 16], [200, 5]]); await p.mouse.up(); await wait(400); note("sheet: far then back returns", await p.shut() === 0 && await p.y() === 0, { end: await p.y(), closed: await p.shut() }); });
await attempt("sheet: far, rest, release goes by distance", async () => { const p = await sheetPage(); await drag(p, [[100, 16], [200, 300]]); await p.mouse.up(); await wait(500); const far = await p.shut(); const q = await sheetPage(); await drag(q, [[40, 16], [100, 300]]); await q.mouse.up(); await wait(400); note("sheet: far, rest, release goes by distance", far === 1 && await q.shut() === 0, { far, near: await q.shut() }); });
await attempt("sheet: caught mid-move doesn't jump", async () => { const p = await sheetPage(); await drag(p, [[100, 16], [125, 200]]); await p.mouse.up(); await wait(30); const r = await p.evaluate(() => { const before = new DOMMatrixReadOnly(getComputedStyle(s).transform).m42; return before; }); await p.mouse.move(400, 300); const mid = await p.y(); await p.mouse.down(); const after = await p.y(); await wait(150); const held = await p.y(); await p.mouse.up(); note("sheet: caught mid-move doesn't jump", Math.abs(after - held) < 0.5 && held > 0 && held <= mid + 0.5, { before: r, mid, after, held }); });
await attempt("sheet: pulls past the top with resistance", async () => { const p = await sheetPage(); await drag(p, [[-60, 16], [-100, 50]]); const y = await p.y(); await p.mouse.up(); note("sheet: pulls past the top with resistance", y < 0 && y > -60, y); });
if (engine === "chromium") await attempt("sheet: touch", async () => {
  const p = await sheetPage({ hasTouch: true, isMobile: true, viewport: { width: 400, height: 600 } });
  const cdp = await p.context().newCDPSession(p);
  const t = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  const pull = async (ys, gap, hold = 0) => { await t("touchStart", [{ x: 200, y: 230, id: 1 }]); for (const y of ys) { await t("touchMove", [{ x: 200, y: 230 + y, id: 1 }]); await wait(gap); } await wait(hold); };
  await pull([10, 25, 40, 50], 40, 120); await t("touchEnd", []); await wait(400); const slow = { y: await p.y(), closed: await p.shut() };
  await pull([10, 25, 40], 30); await t("touchStart", [{ x: 200, y: 270, id: 1 }, { x: 300, y: 240, id: 2 }]); await t("touchMove", [{ x: 200, y: 270, id: 1 }, { x: 300, y: 390, id: 2 }]); const second = await p.y(); await t("touchCancel", []); await wait(400); const cancelled = { y: await p.y(), closed: await p.shut() };
  await pull([30, 70, 110], 8); await t("touchEnd", []); await wait(500); const flick = { y: await p.y(), closed: await p.shut() };
  note("sheet: touch slow, second finger, cancel, flick", slow.y === 0 && slow.closed === 0 && Math.abs(second - 32) < 2 && cancelled.y === 0 && cancelled.closed === 0 && flick.closed === 1, { slow, second, cancelled, flick });
});

// ---- motion defaults
const css = blocks("suede-improve-animations/references/motion-defaults.md", "css");
await attempt("undefined variable", async () => { const p = await fresh(`<style>#a{transition:opacity 1s;transition:opacity 200ms var(--nope)}#b{transition:opacity 200ms var(--nope, ease-out)}</style><div id=a></div><div id=b></div>`); const g = await p.evaluate(() => [getComputedStyle(a).transitionDuration, getComputedStyle(b).transitionDuration]); note("undefined variable turns it off, fallback works", g[0] === "0s" && g[1] === "0.2s", g); });
const menuCss = css.find((c) => c.includes("data-closed") && c.includes("visibility 0s"));
await attempt("closed menu", async () => {
  const p = await fresh(`<style>.menu{position:fixed;inset:0 auto auto 0;width:300px;height:300px;background:#fff}${menuCss}#page{position:fixed;inset:0 auto auto 0;width:300px;height:300px}</style><button id=page>page</button><div class=menu id=m data-closed tabindex=-1><button id=i style="transition:all 300ms">x</button><button id=j>y</button></div>`);
  const g = await p.evaluate(async () => { const out = {}; const w = (ms) => new Promise((r) => setTimeout(r, ms)); delete m.dataset.closed; i.focus(); out.childFocus = document.activeElement.id; j.focus(); out.focusAtOnce = document.activeElement.id; await w(250); m.dataset.closed = ""; await w(30); out.under = document.elementFromPoint(200, 200).id; out.midVisible = getComputedStyle(m).visibility; const seen = []; const t0 = performance.now(); while (performance.now() - t0 < 150) { await new Promise((r) => requestAnimationFrame(r)); seen.push(+getComputedStyle(m).opacity); } out.midOpacity = seen.find((o) => o > 0 && o < 1) ?? 0; await w(60); out.endVisible = getComputedStyle(m).visibility; out.childLater = getComputedStyle(i).visibility; await w(400); out.childEnd = getComputedStyle(i).visibility; return out; });
  note("closed menu: focus at once, clicks pass, fade shows, then gone", g.focusAtOnce === "j" && g.under === "page" && g.midOpacity > 0 && g.midOpacity < 1 && g.midVisible === "visible" && g.endVisible === "hidden", g);
  note("child with transition: all outlives its parent", g.childLater === "visible" && g.childEnd === "hidden", g);
});
await attempt("fixed child", async () => {
  const g = {};
  for (const [name, style] of Object.entries({ plain: "", translateY0: "transform:translateY(0)", translate: "translate:0 1px", scale: "scale:1.01", rotate: "rotate:1deg", filter: "filter:blur(0px)", backdrop: "backdrop-filter:blur(1px)", perspective: "perspective:100px", containLayout: "contain:layout", containPaint: "contain:paint", willChange: "will-change:transform", forwardsNone: "animation:x 50ms forwards", bothFromOnly: "animation:y 50ms both", backwards: "animation:y 50ms backwards" })) {
    const p = await fresh(`<style>body{margin:0}@keyframes x{from{transform:translateY(9px)}to{transform:none}}@keyframes y{from{transform:translateY(9px)}}#f{position:fixed;top:10px;left:0}</style><div style="height:3000px;${style}"><button id=f>x</button></div>`);
    await wait(200); g[name] = await p.evaluate(async () => { scrollTo(0, 500); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(f.getBoundingClientRect().top); }); await p.context().close();
  }
  const moved = Object.entries(g).filter(([, top]) => top < 0).map(([n]) => n);
  note("fixed child: which parents unfix it", !moved.includes("plain") && !moved.includes("backwards") && moved.length === 12, { moved, stayed: Object.keys(g).filter((n) => !moved.includes(n)) });
});
await attempt("dialog in transformed parent", async () => { const p = await fresh(`<div style="transform:translateY(5px);height:3000px"><dialog id=d style="position:fixed;top:10px;margin:0 auto">x</dialog></div>`); const g = await p.evaluate(async () => { d.showModal(); scrollTo(0, 500); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return d.getBoundingClientRect().top; }); note("showModal dialog escapes a transformed parent", g === 10, g); });
await attempt("turning around", async () => { const p = await fresh(`<style>#a{opacity:0;transition:opacity 1000ms linear}#a.on{opacity:1}</style><div id=a></div>`); const g = await p.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); await w(50); a.className = "on"; await w(300); const t = performance.now(); a.className = ""; await new Promise((r) => a.addEventListener("transitionend", r, { once: true })); return Math.round(performance.now() - t); }); note("turned-around transition is shorter, and its end event fires on release", g > 200 && g < 500, g); });
await attempt("keyframes restart", async () => { const p = await fresh(`<style>#a{width:10px;height:10px}#a.on{animation:i 600ms linear}#a.off{animation:o 600ms linear}@keyframes i{from{transform:translateX(0)}to{transform:translateX(100px)}}@keyframes o{from{transform:translateX(100px)}to{transform:translateX(0)}}</style><div id=a></div>`); const g = await p.evaluate(async () => { const x = () => Math.round(a.getBoundingClientRect().left); const w = (ms) => new Promise((r) => setTimeout(r, ms)); a.className = "on"; await w(150); const mid = x(); a.className = "off"; await w(20); return [mid, x()]; }); note("keyframes jump when reversed", g[1] - g[0] > 30, g); });
await attempt("span", async () => { const p = await fresh(`<span id=a style="transform:translateX(50px)">hi</span><br><span id=b style="display:inline-block;transform:translateX(50px)">hi</span>`); const g = await p.evaluate(() => [a, b].map((e) => Math.round(e.getBoundingClientRect().left))); note("transform does nothing on an inline span", g[1] - g[0] === 50, g); });
const startCss = css.find((c) => c.includes("@starting-style"));
await attempt("starting-style", async () => { const p = await fresh(`<style>${startCss}</style>`); const g = await p.evaluate(async () => { const t = document.createElement("div"); t.className = "toast"; t.textContent = "x"; document.body.append(t); const seen = []; const t0 = performance.now(); while (performance.now() - t0 < 300) { await new Promise((r) => requestAnimationFrame(r)); seen.push(+getComputedStyle(t).opacity); } const mid = seen.find((o) => o > 0 && o < 1) ?? 0; return [mid, +getComputedStyle(t).opacity]; }); note("starting-style fades a new element in", g[0] > 0 && g[0] < 1 && g[1] === 1, g); });
await attempt("reduced", async () => { const p = await fresh(`<style>.menu{transform:scale(.9)}.live{animation:z 1s infinite}@keyframes z{50%{opacity:0}}${startCss}</style><div class=menu id=m data-closed></div><div class=live id=l></div>`, { reducedMotion: "reduce" }); const g = await p.evaluate(() => [getComputedStyle(m).transform, l.getAnimations().length]); note("reduced-motion block wins", g[0] === "none" && g[1] === 0, g); });

// ---- intro sequence
await attempt("intro", async () => { const seq = blocks("suede-animation-tools/references/sequences.md", "css")[0]; const p = await fresh(`<style>${seq}</style><div id=host></div>`); await p.evaluate(() => { host.innerHTML = '<div class=intro id=n><p>1</p><p class=second>2</p><p class=third>3</p></div>'; }); const g = await p.evaluate(async () => { const d = [...n.children].map((e) => getComputedStyle(e).transitionDelay); const ran = [...n.children].map((e) => e.getAnimations().length); await new Promise((r) => setTimeout(r, 900)); return { d, ran, end: [...n.children].map((e) => getComputedStyle(e).opacity + getComputedStyle(e).translate) }; }); note("intro sequence", g.d.join("|") === "0s, 0s|0.09s|0.15s" && g.ran.every((r) => r === 2) && g.end.every((e) => e === "1none"), g); });

// ---- measuring snippets
await attempt("measure", async () => {
  const [one, two] = blocks("suede-ui-research/references/look-and-measure.md", "js");
  const p = await fresh(`<style>dialog{width:300px;padding:20px;border:1px solid red;border-radius:12px;font-size:15px}#m{opacity:0;transition:opacity 180ms ease-out}#m.on{opacity:1}</style><dialog open>hi</dialog><div id=m role=menu>menu</div>`);
  const g = await p.evaluate(one.trim().replace(/;$/, ""));
  note("measuring snippet reads a part", /^342 x/.test(g.size) && g.padding === "20px" && g.corners === "12px" && /^15px/.test(g.text), g);
  const logged = []; p.on("console", async (m) => logged.push(await Promise.all(m.args().map((a) => a.jsonValue()))));
  await p.evaluate(two.replace("+ 10000", "+ 900")); await p.evaluate(() => { m.className = "on"; }); await wait(1300);
  const row = logged.flat(2)[0]; note("movement snippet lists what ran", row?.ms === 180 && /menu/.test(row?.part) && row?.what === "opacity", row);
});

// ---- layout shift recorder
if (engine === "chromium") await attempt("shift recorder", async () => {
  const js = blocks("suede-design/references/layout-shift.md", "js")[0]; const c = await browser.newContext(); const p = await c.newPage(); await p.addInitScript(js);
  const f = path.resolve("out/shift.html"); fs.writeFileSync(f, `<!doctype html><body><div id=slot></div><button id=pay class=big>Pay</button><script>setTimeout(()=>{slot.style.height="120px"},700)</script>`); await p.goto(pathToFileURL(f).href); await wait(1300); const g = await p.evaluate(() => window.__jumps); await p.screenshot({ path: "out/jumps.png" }); fs.rmSync(f); note("shift recorder names what moved", g.some((s) => s.part === "button #pay big" && s.down === 120), g); });

// ---- phone sample
const base = (d, f = "index.html") => pathToFileURL(path.resolve(".scratch/samples", d, f)).href;
await attempt("phone", async () => {
  const phone = engine === "firefox" ? { viewport: { width: 390, height: 844 } } : { ...pw.devices[engine === "webkit" ? "iPhone 13" : "Pixel 7"] };
  delete phone.defaultBrowserType;
  const look = async (d) => { const c = await browser.newContext(phone); const p = await c.newPage(); await p.goto(base("phone/" + d)); await wait(200);
    const g = await p.evaluate(() => { const q = (s) => document.querySelector(s); const icon = q(".icon").getBoundingClientRect(); const hit = document.elementFromPoint(icon.left - 6, icon.top + icon.height / 2); const t = q(".track"); t.scrollLeft = 200; return { coarse: matchMedia("(pointer: coarse)").matches, hover: matchMedia("(hover: hover) and (pointer: fine)").matches, field: getComputedStyle(q("input")).fontSize, iconHit: hit === q(".icon"), select: getComputedStyle(q("#address")).webkitUserSelect ?? getComputedStyle(q("#address")).userSelect, rowScrolls: t.scrollLeft > 50, card: q(".card").offsetWidth, wide: document.documentElement.scrollWidth <= innerWidth }; });
    await p.screenshot({ path: `out/phone-${d}-${engine}.png` });
    if (d === "trial") { await p.evaluate(() => { const s = document.querySelector(".scroll"); s.scrollTop = s.scrollHeight; }); await wait(100); g.payShown = await p.evaluate(() => { const r = document.querySelector(".pay").getBoundingClientRect(); return r.bottom <= innerHeight && r.height > 0; }); }
    await c.close(); return g; };
  const a = await look("before"), b = await look("trial");
  const touch = engine !== "firefox";
  note("phone sample before and after", b.iconHit && !a.iconHit && b.rowScrolls && !a.rowScrolls && b.card === 240 && (engine !== "chromium" || (a.select === "none" && b.select !== "none")) && b.payShown && b.wide && (!touch || (b.field === "16px" && a.field === "14px" && !b.hover)), { before: a, after: b });
});
await attempt("liftBar", async () => { const js = blocks("suede-phone-fixes/references/fixes.md", "js")[0]; const p = await fresh(`<div class=bottom-bar>x</div>`); await p.addScriptTag({ content: js }); await wait(100); const g = await p.evaluate(() => document.documentElement.style.getPropertyValue("--keyboard")); const h = await p.evaluate(() => { const real = window.visualViewport; Object.defineProperty(real, "height", { value: innerHeight - 300, configurable: true }); real.dispatchEvent(new Event("resize")); return document.documentElement.style.getPropertyValue("--keyboard"); }); note("keyboard bar script", g === "0px" && h === "300px" && !p.errors.length, [g, h, p.errors]); });

// ---- motion sample
await attempt("motion", async () => {
  const look = async (d) => { const c = await browser.newContext({ viewport: { width: 900, height: 600 } }); const p = await c.newPage(); await p.goto(base("motion/" + d)); await wait(800); const g = {};
    g.help = await p.evaluate(async () => { const q = document.querySelector(".help"); const a = q.getBoundingClientRect().top; scrollTo(0, 400); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const b = q.getBoundingClientRect().top; scrollTo(0, 0); return Math.round(b - a); });
    await p.evaluate(() => { account.click(); }); await wait(60); await p.evaluate(() => account.click()); await wait(800); g.twoPresses = await p.evaluate(() => menu.classList.contains("open"));
    if (g.twoPresses) { await p.evaluate(() => account.click()); await wait(700); }
    await p.evaluate(() => { account.focus(); }); await p.keyboard.press(engine === "webkit" ? "Alt+Tab" : "Tab"); g.tabGoesTo = await p.evaluate(() => document.activeElement.textContent || document.activeElement.tagName);
    await p.evaluate(() => { for (let i = 0; i < 3; i++) save.click(); }); await wait(100); g.toasts = await p.evaluate(() => document.querySelectorAll(".toast").length);
    await p.evaluate(() => ask.click()); await wait(350); await p.evaluate(() => no.click()); await wait(50); g.behind = await p.evaluate(() => { const r = save.getBoundingClientRect(); return document.elementFromPoint(r.left + 5, r.top + 5)?.id; }); await wait(600);
    g.held = await p.evaluate(() => { for (let i = 0; i < 9; i++) dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, repeat: i > 0 })); return palette.classList.contains("open"); }); await p.evaluate(() => palette.classList.remove("open"));
    await p.evaluate(() => account.click()); await wait(75); await p.screenshot({ path: `out/motion-${d}-${engine}.png` }); g.at75ms = await p.evaluate(() => +(+getComputedStyle(menu).opacity).toFixed(2));
    await c.close(); return g; };
  const a = await look("before"), b = await look("trial");
  note("motion sample before and after", a.help !== 0 && b.help === 0 && a.twoPresses === true && b.twoPresses === false && /Profile/.test(a.tabGoesTo) && !/Profile/.test(b.tabGoesTo) && a.toasts === 3 && b.toasts === 1 && a.behind !== "save" && b.behind === "save" && b.held, { before: a, after: b });
});
await browser.close();
fs.writeFileSync(`out/results-${engine}.json`, JSON.stringify(results, null, 1));
