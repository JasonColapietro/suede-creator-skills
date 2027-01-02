#!/usr/bin/env node
// Finds likely phone problems in a web project's own files. Read-only.
// Usage: node phone-scan.mjs <file-or-folder> [--json]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { atRules, fullSelector, lineOf, readSources, splitList } from "./css-rules.mjs";

const FIELD = /(^|[\s,>+~(])(input|textarea|select)\b(?![-\w])/i;
const px = (value) => {
  const match = /^([\d.]+)(px|rem|em|pt)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * ({ px: 1, rem: 16, em: 16, pt: 4 / 3 })[match[2]];
};
const zero = (value) => /^0(px|rem|em)?$/.test(value.trim());
// The size inside a `font` shorthand, such as "600 14px/1.4 system-ui".
const shorthandSize = (value) => /(?:^|\s)([\d.]+(?:px|rem|em|pt))(?:\s*\/|\s)/.exec(value)?.[1] ?? null;
const fieldSize = (item) => (item.prop === "font-size" ? px(item.value.replace(/^max\(\s*1rem\s*,\s*16px\s*\)$/, "16px")) : item.prop === "font" ? px(shorthandSize(item.value) ?? "") : null);
const TOUCH = /pointer:\s*coarse|hover:\s*none/;
const fieldNames = (selector) => splitList(selector).map((part) => FIELD.exec(part)?.[2].toLowerCase()).filter(Boolean);

export function scan(target) {
  const sources = readSources(target);
  const leads = [];
  const add = (id, file, line, found) => leads.push({ id, file, line, found: found.replace(/\s+/g, " ").slice(0, 110) });
  const rules = sources.flatMap((source) => source.rules.map((rule) => ({ ...rule, file: source.file })));
  const everything = sources.map((source) => source.text).join("\n");
  const hasPressedStyle = rules.some((rule) => /:active\b/.test(rule.selector)) || /\bactive:[\w[-]/.test(everything);
  const coversNotch = /viewport-fit\s*=\s*cover|viewportFit\s*:\s*["']cover/.test(everything);
  let usesInsets = null;
  // Fields that a touch-only rule already raises to 16 px, and bars it already unpins.
  const raised = new Set();
  const unpinned = new Set();
  for (const rule of rules) {
    if (!TOUCH.test(atRules(rule))) continue;
    if (rule.declarations.some((item) => fieldSize(item) >= 16)) for (const name of fieldNames(rule.selector)) raised.add(name);
    if (rule.declarations.some((item) => item.prop === "position" && /^(static|relative)$/.test(item.value))) unpinned.add(fullSelector(rule));
  }

  for (const rule of rules) {
    const selector = fullSelector(rule);
    const around = atRules(rule);
    const value = (prop) => rule.declarations.findLast((item) => item.prop === prop);
    for (const item of rule.declarations) {
      if (/^(min-|max-)?(height|block-size)$/.test(item.prop) && /\b100vh\b/.test(item.value)) {
        const replaced = rule.declarations.some((next) => next.prop === item.prop && /\b100[ds]vh\b/.test(next.value));
        if (!replaced) add("full-height", rule.file, item.line, `${selector} { ${item.prop}: ${item.value} }`);
      }
      const size = fieldSize(item);
      if (size !== null && size < 16 && FIELD.test(rule.selector) && !fieldNames(rule.selector).every((name) => raised.has(name))) {
        const last = rule.declarations.findLast((next) => fieldSize(next) !== null);
        if (last === item && !/pointer:\s*fine|hover:\s*hover/.test(around)) add("input-zoom", rule.file, item.line, `${selector} { ${item.prop}: ${item.value} }`);
      }
      if (item.prop === "-webkit-tap-highlight-color" && /transparent|rgba?\([^)]*[,/]\s*0\s*\)/.test(item.value) && !hasPressedStyle)
        add("no-press-feedback", rule.file, item.line, `${selector} removes the tap flash and nothing in the project has an :active style`);
      if (/^(-webkit-)?user-select$/.test(item.prop) && item.value === "none" && /(^|,)\s*(\*|html|body|:root)\s*(,|$)/.test(rule.selector)) {
        const pair = item.prop !== "user-select" && value("user-select")?.value === "none";
        if (!pair) add("text-locked", rule.file, item.line, `${selector} { ${item.prop}: none }`);
      }
      if (item.prop === "touch-action" && item.value === "none" && /(^|,)\s*(\*|html|body|:root|main)\s*(,|$)/.test(rule.selector))
        add("scroll-blocked", rule.file, item.line, `${selector} { touch-action: none }`);
      if (/env\(\s*safe-area-inset/.test(item.value)) usesInsets ??= { file: rule.file, line: item.line };
    }
    if (/:hover\b/.test(rule.selector) && !/hover:\s*hover/.test(around) && rule.declarations.length)
      add("stuck-hover", rule.file, rule.line, selector);
    const fixed = /^(fixed|sticky)$/.test(value("position")?.value ?? "");
    const bottom = value("bottom") ?? value("inset-block-end");
    const inset = value("inset");
    const isFull = inset && inset.value.split(" ").every(zero);
    if (fixed && !unpinned.has(selector) && !isFull && bottom && zero(bottom.value) && !(value("top") && zero(value("top").value))) {
      if (!rule.declarations.some((item) => /safe-area-inset-bottom/.test(item.value)))
        add("under-home-bar", rule.file, bottom.line, `${selector} sits at the bottom edge with no safe-area space`);
    }
    const width = px(value("width")?.value ?? "");
    const height = px(value("height")?.value ?? "");
    const className = /^\.([\w-]+)$/.exec(rule.selector.trim())?.[1];
    if (className && width && height && Math.min(width, height) < 44) {
      const onControl = new RegExp(`<(button|a)\\b[^>]*\\bclass(Name)?=["'{][^"'}>]*(?<![\\w-])${className}(?![\\w-])`, "i");
      const grown = rules.some((next) => new RegExp(`\\.${className}::?(after|before)\\b`).test(next.selector));
      if (!grown && onControl.test(everything)) add("small-target", rule.file, rule.line, `${selector} is ${width} by ${height} px`);
    }
  }

  let viewport = false;
  let fullPage = null;
  for (const source of sources) {
    const { file, kind, text } = source;
    if (kind === "markup" && /<html[\s>]/i.test(text)) fullPage ??= file;
    for (const match of text.matchAll(/<meta\b[^>]*name=["']viewport["'][^>]*>/gi)) {
      viewport = true;
      const maximum = /maximum-scale\s*=\s*([\d.]+)/i.exec(match[0]);
      if (/user-scalable\s*=\s*(no|0)/i.test(match[0]) || (maximum && Number(maximum[1]) < 2)) add("zoom-blocked", file, lineOf(text, match.index), match[0]);
      if (!/width\s*=\s*device-width/i.test(match[0])) add("no-viewport", file, lineOf(text, match.index), match[0]);
    }
    for (const match of text.matchAll(/userScalable\s*:\s*false|maximumScale\s*:\s*1\b/g)) add("zoom-blocked", file, lineOf(text, match.index), match[0]);
    if (/export\s+const\s+viewport\b|name:\s*["']viewport["']/.test(text)) viewport = true;
    if (kind === "style") continue;
    for (const match of text.matchAll(/(?<![\w-])(min-|max-)?h-(screen|\[100vh\])(?![\w-])/g)) add("full-height", file, lineOf(text, match.index), match[0]);
    for (const match of text.matchAll(/<(input|textarea|select|Input|Textarea)\b(?:[^>"'{}]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*>/g)) {
      const tag = match[0];
      const line = lineOf(text, match.index);
      const small = /(?<![\w:-])text-(xs|sm|\[(\d+)px\])(?![\w-])/.exec(tag);
      if (small && !(small[2] && Number(small[2]) >= 16)) add("input-zoom", file, line, tag);
      const name = /\b(?:name|id|placeholder|autoComplete|autocomplete)=["'{]*([\w @.-]+)/.exec(tag)?.[1] ?? "";
      const plain = !/\btype=/.test(tag) || /\btype=["']text["']/.test(tag);
      if (/^(input)$/i.test(match[1]) && plain && !/\binputmode=/i.test(tag)) {
        const wants = /e-?mail/i.test(name) ? "type=email" : /phone|mobile|\btel/i.test(name) ? "type=tel" : /\b(otp|code|pin)\b|one-time/i.test(name) ? "inputmode=numeric" : null;
        if (wants) add("wrong-keypad", file, line, `${tag} (wants ${wants})`);
      }
      if (/\btype=["']number["']/.test(tag) && /\b(otp|code|pin|card|zip|postcode|phone|tel)\b|one-time/i.test(name)) add("wrong-keypad", file, line, `${tag} (type=number drops leading zeros)`);
    }
    for (const match of text.matchAll(/addEventListener\(\s*["']touchmove["'][\s\S]{0,240}?preventDefault\(/g)) add("scroll-blocked", file, lineOf(text, match.index), "touchmove listener calls preventDefault");
  }
  if (fullPage && !viewport) add("no-viewport", fullPage, 1, "full page with no viewport meta tag");
  if (usesInsets && !coversNotch) add("insets-are-zero", usesInsets.file, usesInsets.line, "safe-area-inset is used but viewport-fit=cover was not found");
  return { files: sources.length, leads };
}

export const LABELS = {
  "no-viewport": "Page is laid out at desktop width",
  "zoom-blocked": "People can't pinch to zoom",
  "full-height": "Full-height box is taller than the visible screen",
  "insets-are-zero": "Notch spacing has no effect",
  "under-home-bar": "Bottom bar can sit under the home indicator",
  "stuck-hover": "Hover style can stay on after a tap",
  "no-press-feedback": "Nothing shows that a tap landed",
  "input-zoom": "Focusing the field zooms the page on iPhone",
  "wrong-keypad": "Field opens the wrong keyboard",
  "small-target": "Control is smaller than a fingertip",
  "scroll-blocked": "Scrolling may be blocked",
  "text-locked": "Nobody can copy text",
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const target = process.argv[2];
  if (!target || !fs.existsSync(target)) {
    console.error("Usage: node phone-scan.mjs <file-or-folder> [--json]");
    process.exit(2);
  }
  const root = path.resolve(target);
  const result = scan(root);
  const base = fs.statSync(root).isDirectory() ? root : path.dirname(root);
  const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (process.argv.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    for (const [id, label] of Object.entries(LABELS)) {
      const hits = result.leads.filter((lead) => lead.id === id);
      if (!hits.length) continue;
      console.log(`\n${label} [${id}] ${hits.length}`);
      for (const hit of hits.slice(0, 15)) console.log(`  ${path.relative(base, hit.file)}:${hit.line}  ${hit.found}`);
      if (hits.length > 15) console.log(`  and ${hits.length - 15} more (use --json)`);
    }
    console.log(`\n${count(result.files, "file")} read, ${count(result.leads.length, "lead")}. A lead is a place to look, not a confirmed fault.`);
  }
}
