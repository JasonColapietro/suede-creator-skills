import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { driftedCopies } from "../scripts/sync-collectors.mjs";
import { scan as motionScan } from "../skills/suede-improve-animations/scripts/motion-scan.mjs";
import { scan as phoneScan } from "../skills/suede-phone-fixes/scripts/phone-scan.mjs";

const withFiles = (files, run) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ui-scan-"));
  try {
    for (const [name, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), text);
    }
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};
const ids = (result) => [...new Set(result.leads.map((lead) => lead.id))].sort();

test("phone scan marks each planted fault at its line", () => {
  const result = withFiles({
    "index.html": `<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
</head><body><button class="round">x</button>
<input name="email">
<input name="pin" type="number">
</body></html>`,
    "a.css": `body { -webkit-user-select: none; }
.app { height: 100vh; }
.add { -webkit-tap-highlight-color: transparent; }
.add:hover { color: red; }
input { font: 14px system-ui; }
.bar { position: fixed; bottom: 0; }
.round { width: 28px; height: 28px; }`,
    "a.js": `row.addEventListener("touchmove", (e) => { e.preventDefault(); });`,
  }, phoneScan);
  assert.deepEqual(ids(result), ["full-height", "input-zoom", "no-press-feedback", "scroll-blocked", "small-target", "stuck-hover", "text-locked", "under-home-bar", "wrong-keypad", "zoom-blocked"]);
  const at = (id) => result.leads.filter((lead) => lead.id === id).map((lead) => lead.line);
  assert.deepEqual(at("stuck-hover"), [4]);
  assert.deepEqual(at("wrong-keypad"), [4, 5]);
});

test("phone scan is quiet once the faults are fixed", () => {
  const result = withFiles({
    "index.html": `<html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head>
<body><button class="round">x</button><input name="email" type="email"></body></html>`,
    "a.css": `.app { height: 100vh; height: 100dvh; }
@media (hover: hover) and (pointer: fine) { .add:hover { color: red; } }
input { font-size: 14px; }
@media (pointer: coarse) { input { font-size: max(1rem, 16px); } .bar { position: static; } }
.bar { position: fixed; bottom: 0; }
.round { width: 28px; height: 28px; position: relative; }
.round::after { content: ""; position: absolute; width: 44px; height: 44px; }`,
  }, phoneScan);
  assert.deepEqual(result.leads, []);
});

test("motion scan marks each planted fault", () => {
  const result = withFiles({
    "a.css": `/* TODO prefers-reduced-motion */
.page { animation: rise 200ms both; }
@keyframes rise { from { transform: translateY(8px); } }
.help { position: fixed; bottom: 0; }
.side { transition: width 200ms var(--nope); }
button { transition: all 200ms ease; }
button:hover { padding: 20px; }
.menu { opacity: 0; transform: scale(0); transition: opacity 900ms ease-in; }
.dim { position: fixed; inset: 0; transition: opacity 200ms; }
.live { animation: pulse 1s infinite; }
@keyframes pulse { 50% { opacity: .5; } }`,
    "a.js": `if (busy) return;
menu.addEventListener("transitionend", done);`,
  }, motionScan);
  assert.deepEqual(ids(result), ["all-properties", "blocks-the-page", "endless", "from-nothing", "ignores-clicks", "kept-transform", "long", "missing-variable", "moves-the-page", "no-calm-version", "slow-start", "still-there", "waits-for-the-end"]);
  assert.match(result.leads.find((lead) => lead.id === "kept-transform").found, /\.help/);
});

test("motion scan reads longhands and leaves page text alone", () => {
  const long = withFiles({ "a.css": ".x { transition-property: width; transition-duration: 900ms; }" }, motionScan);
  assert.ok(ids(long).includes("moves-the-page"));
  const text = withFiles({ "a.html": "<html><body><p>We ease-in to the day, and transition-all of it.</p></body></html>" }, motionScan);
  assert.deepEqual(text.leads, []);
});

test("shared files are identical in every skill that ships them", () => {
  const pairs = [
    ["skills/suede-animation-tools/references/motion-defaults.md", "skills/suede-improve-animations/references/motion-defaults.md"],
    ["skills/suede-phone-fixes/scripts/css-rules.mjs", "skills/suede-improve-animations/scripts/css-rules.mjs"],
  ];
  const root = path.resolve(import.meta.dirname, "..");
  for (const [canonical, copy] of pairs) assert.deepEqual(driftedCopies(root, canonical, [copy]), []);
});
