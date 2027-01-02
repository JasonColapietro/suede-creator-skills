#!/usr/bin/env node
// Lists the motion in a web project and marks likely faults. Read-only.
// Usage: node motion-scan.mjs <file-or-folder> [--json]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { atRules, fullSelector, lineOf, readSources, splitList, stripComments } from "./css-rules.mjs";

const LAYOUT = /^(width|height|min-width|min-height|max-width|max-height|top|right|bottom|left|inset.*|margin.*|padding.*|border(-\w+)?-width|font-size|line-height|gap|flex-basis|grid-template-.*)$/;
const PAINT = /^(box-shadow|filter|backdrop-filter|background-position|border-radius)$/;
const MOVES = /\b(translate|rotate|scale|skew|matrix|perspective)/;
const NAMED = new Set(["ease", "linear", "ease-in", "ease-out", "ease-in-out", "step-start", "step-end"]);
const time = (word) => {
  const match = /^(-?[\d.]+)(ms|s)$/.exec(word);
  return match ? Math.round(Number(match[1]) * (match[2] === "s" ? 1000 : 1)) : null;
};

function words(text) {
  const out = [];
  let depth = 0;
  let word = "";
  for (const c of text) {
    if (c === "(") depth += 1;
    if (c === ")") depth -= 1;
    if (/\s/.test(c) && depth === 0) {
      if (word) out.push(word);
      word = "";
    } else word += c;
  }
  return word ? [...out, word] : out;
}

export function readShorthand(value, resolve = (x) => x) {
  return splitList(value).map((part) => {
    const all = words(resolve(part));
    const times = all.map(time).filter((ms) => ms !== null);
    const easing = all.find((word) => NAMED.has(word) || /^(cubic-bezier|linear|steps)\(/.test(word)) ?? null;
    const rest = all.filter((word) => time(word) === null && word !== easing && !/^var\(/.test(word));
    return { name: rest.find((word) => !/^(infinite|alternate|normal|reverse|alternate-reverse|forwards|backwards|both|none|running|paused|allow-discrete|normal|\d+(\.\d+)?)$/.test(word)) ?? null, ms: times[0] ?? 0, delay: times[1] ?? 0, easing, infinite: all.includes("infinite"), fill: all.find((word) => /^(forwards|both)$/.test(word)) ?? null, off: all.length === 1 && all[0] === "none" };
  });
}

// Rewrites transition-property, -duration and friends as one shorthand, so they are read the same way.
function joinLonghands(rule) {
  const out = [...rule.declarations];
  for (const kind of ["transition", "animation"]) {
    const get = (end) => rule.declarations.findLast((item) => item.prop === `${kind}-${end}`);
    const spent = get("duration");
    if (!spent || rule.declarations.some((item) => item.prop === kind)) continue;
    const names = splitList(get(kind === "transition" ? "property" : "name")?.value ?? "all");
    const times = splitList(spent.value);
    const curves = splitList(get("timing-function")?.value ?? "ease");
    const extra = ["iteration-count", "fill-mode"].map((end) => get(end)?.value ?? "").join(" ").trim();
    const value = names.map((name, i) => `${name} ${times[i % times.length]} ${curves[i % curves.length]} ${extra}`.trim()).join(", ");
    out.push({ prop: kind, value, line: spent.line, joined: true });
  }
  return out;
}

// Only what stands inside quotes, with everything else blanked, so page text is not read as code.
const quotedOnly = (text) => {
  let out = "";
  let last = 0;
  for (const match of text.matchAll(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g)) {
    out += text.slice(last, match.index).replace(/[^\n]/g, " ") + match[0];
    last = match.index + match[0].length;
  }
  return out + text.slice(last).replace(/[^\n]/g, " ");
};
const baseOf = (selector) => splitList(selector).map((part) => part.trim());

export function scan(target) {
  const sources = readSources(target);
  const motion = [];
  const leads = [];
  const add = (id, file, line, found) => {
    const shown = found.replace(/\s+/g, " ").slice(0, 120);
    if (leads.some((lead) => lead.id === id && lead.file === file && lead.line === line && lead.found === shown)) return;
    leads.push({ id, file, line, found: shown });
  };
  const rules = sources.flatMap((source) => source.rules.map((rule) => ({ ...rule, file: source.file, declarations: joinLonghands(rule) })));
  const everything = sources.map((source) => stripComments(source.text, source.kind !== "markup")).join("\n").replace(/<!--[\s\S]*?-->/g, " ");
  const variables = new Map();
  for (const rule of rules) for (const item of rule.declarations) if (item.prop.startsWith("--")) variables.set(item.prop, item.value);
  const setInScript = new Set([...everything.matchAll(/["'](--[\w-]+)["']/g)].map((match) => match[1]));
  const resolve = (value, seen = 0) => seen > 5 ? value : value.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*(?:\([^()]*\)[^()]*)*))?\)/g, (all, name, fallback) => {
    const next = variables.get(name) ?? fallback;
    return next === undefined ? all : resolve(next.trim(), seen + 1);
  });
  const reduced = /prefers-reduced-motion|useReducedMotion|reducedMotion\s*[=:]|motion-(safe|reduce):/.test(everything);
  const calmInScript = /useReducedMotion|reducedMotion\s*[=:]|matchMedia\([^)]*prefers-reduced-motion|motion-(safe|reduce):/.test(everything);
  const calmRules = rules.filter((rule) => /prefers-reduced-motion/.test(atRules(rule))).map((rule) => rule.selector).join(" ");
  const isCalm = (selector) => calmInScript || /(^|[\s,(])\*/.test(calmRules) || (selector.match(/[.#][\w-]+/g) ?? [selector]).some((name) => calmRules.includes(name));
  const fixedOnes = rules.filter((rule) => rule.declarations.some((item) => item.prop === "position" && item.value === "fixed")).map(fullSelector);
  const frames = new Map();
  for (const rule of rules) {
    const name = /^@(?:-webkit-)?keyframes\s+([\w-]+)/.exec(rule.context.at(-1) ?? "")?.[1];
    if (name) frames.set(name, [...(frames.get(name) ?? []), rule]);
  }

  for (const rule of rules) {
    if (/keyframes/.test(rule.context.join(" "))) continue;
    const selector = fullSelector(rule);
    const inReduced = /prefers-reduced-motion:\s*reduce/.test(atRules(rule));
    for (const item of rule.declarations) {
      if (!/^(-webkit-)?(transition|animation)(-property|-duration|-timing-function)?$/.test(item.prop)) continue;
      for (const [, name] of item.value.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
        if (!item.joined && !variables.has(name) && !setInScript.has(name)) add("missing-variable", rule.file, item.line, `${selector} uses ${name}, which is not defined here`);
      }
      if (item.prop === "transition-property" && /\ball\b/.test(item.value)) add("all-properties", rule.file, item.line, `${selector} { ${item.prop}: ${item.value} }`);
      if (!/^(-webkit-)?(transition|animation)$/.test(item.prop)) continue;
      const kind = item.prop.replace("-webkit-", "");
      for (const part of readShorthand(item.value, resolve)) {
        if (part.off) continue;
        if (inReduced && part.infinite && part.ms < 50) add("fast-loop", rule.file, item.line, `${selector} { ${item.prop}: ${item.value} }`);
        const looks = kind === "animation" ? frames.get(part.name) ?? [] : [];
        motion.push({ kind, file: rule.file, line: item.line, selector, what: part.name ?? "all", ms: part.ms, easing: part.easing ?? (part.ms ? "ease (default)" : null), infinite: part.infinite });
        if (kind === "transition" && part.ms > 0 && (part.name === null || part.name === "all")) {
          if (!item.joined) add("all-properties", rule.file, item.line, `${selector} { transition: ${item.value} }`);
          for (const next of rules) {
            const state = fullSelector(next);
            if (!baseOf(selector).some((one) => baseOf(state).some((other) => other !== one && other.startsWith(one) && /^[:.[]/.test(other.slice(one.length))))) continue;
            const resized = next.declarations.find((change) => LAYOUT.test(change.prop));
            if (resized) add("moves-the-page", next.file, resized.line, `${state} changes ${resized.prop} while ${selector} animates everything`);
          }
        }
        if (part.easing === "ease-in") add("slow-start", rule.file, item.line, `${selector} { ${item.prop}: ${item.value} }`);
        if (kind === "transition" && part.ms > 0 && LAYOUT.test(part.name ?? "")) add("moves-the-page", rule.file, item.line, `${selector} animates ${part.name}`);
        if (kind === "transition" && part.ms > 0 && PAINT.test(part.name ?? "")) add("repaints", rule.file, item.line, `${selector} animates ${part.name}`);
        if (part.ms > 320 && !part.infinite) add("long", rule.file, item.line, `${selector} ${part.name ?? "all"} ${part.ms}ms`);
        const changes = looks.flatMap((frame) => frame.declarations.map((change) => change.prop));
        if (changes.some((prop) => LAYOUT.test(prop))) add("moves-the-page", rule.file, item.line, `${selector} runs ${part.name}, which animates ${changes.find((prop) => LAYOUT.test(prop))}`);
        if (part.fill && changes.some((prop) => /^(transform|translate|scale|rotate|filter|perspective)$/.test(prop))) add("kept-transform", rule.file, item.line, `${selector} keeps ${part.name} after it ends${fixedOnes.length ? `. Fixed elements in these files: ${fixedOnes.slice(0, 3).join(", ")}` : ""}`);
        if (part.infinite) add("endless", rule.file, item.line, `${selector} loops ${part.name}`);
        if (part.infinite && !inReduced && !/no-preference/.test(atRules(rule)) && !isCalm(selector)) add("no-calm-version", rule.file, item.line, `${selector} loops ${part.name}`);
      }
    }
    const value = (prop) => rule.declarations.findLast((item) => item.prop === prop)?.value;
    const covers = value("position") === "fixed" && (/^0(px)?$/.test(value("inset") ?? "") || ["top", "right", "bottom", "left"].every((side) => /^0(px)?$/.test(value(side) ?? "")));
    if (covers && rule.declarations.some((item) => /^(transition|animation)$/.test(item.prop) && item.value !== "none")) {
      const names = selector.match(/[.#][\w-]+/g) ?? [selector];
      const handled = rules.some((next) => names.some((name) => fullSelector(next).includes(name)) && next.declarations.some((item) => item.prop === "pointer-events"));
      if (!handled) add("blocks-the-page", rule.file, rule.line, `${selector} covers the screen and nothing turns its clicks off as it leaves`);
    }
    const scale = rule.declarations.find((item) => (item.prop === "transform" && /scale(3d|[XY])?\(\s*0(\.0+)?\s*[,)]/.test(item.value)) || (item.prop === "scale" && /^0(\.0+)?$/.test(item.value)));
    if (scale) add("from-nothing", rule.file, scale.line, `${selector} { ${scale.prop}: ${scale.value} }`);
    const gone = rule.declarations.find((item) => item.prop === "opacity" && /^0(\.0+)?%?$/.test(item.value));
    if (gone && !/starting-style|::?(before|after|backdrop)/.test(`${atRules(rule)} ${selector}`) && !rule.declarations.some((item) => /^(visibility|display|content-visibility)$/.test(item.prop))) add("still-there", rule.file, gone.line, `${selector} is only see-through when hidden`);
  }
  for (const [name, list] of frames) for (const frame of list) {
    const scale = frame.declarations.find((item) => item.prop === "transform" && /scale(3d|[XY])?\(\s*0(\.0+)?\s*[,)]/.test(item.value));
    if (scale) add("from-nothing", frame.file, scale.line, `@keyframes ${name} ${frame.selector} { ${scale.value} }`);
  }
  const moving = rules.some((rule) => rule.declarations.some((item) => /^(transform|translate|scale|rotate)$/.test(item.prop) && (MOVES.test(item.value) || item.prop !== "transform")));
  if (motion.length && moving && !reduced) add("no-calm-version", motion[0].file, motion[0].line, "something moves and prefers-reduced-motion appears nowhere");

  for (const { file, kind, text } of sources) {
    if (kind === "style") continue;
    const find = (pattern, id, note) => {
      for (const match of text.matchAll(pattern)) add(id, file, lineOf(text, match.index), note ?? match[0]);
    };
    const BUSY = "(?:is)?(?:animating|transitioning|closing|opening|moving|busy|locked)";
    find(new RegExp(`\\bif\\s*\\([^)\\n]*(?<![\\w$])(?:this\\.)?${BUSY}(?:\\.current)?\\b[^)\\n]*\\)\\s*\\{?\\s*return\\b`, "gi"), "ignores-clicks");
    find(new RegExp(`\\bif\\s*\\(\\s*!\\s*(?:this\\.)?${BUSY}(?:\\.current)?\\b[^)\\n]*\\)`, "gi"), "ignores-clicks");
    find(new RegExp(`\\bdisabled=\\{[^}\\n]*(?<![\\w$])${BUSY}\\b[^}\\n]*\\}`, "gi"), "ignores-clicks");
    find(/addEventListener\(\s*["'](?:transitionend|animationend)["']|\bon(?:TransitionEnd|AnimationEnd)=/g, "waits-for-the-end");
    const quoted = quotedOnly(text);
    const findQuoted = (pattern, id) => {
      for (const match of quoted.matchAll(pattern)) add(id, file, lineOf(text, match.index), match[0]);
    };
    findQuoted(/(?<![\w:-])transition-all(?![\w-])/g, "all-properties");
    findQuoted(/(?<![\w-])(?:[\w-]+:)*ease-in(?!-|\w)/g, "slow-start");
    findQuoted(/(?<![\w-])(?:[\w-]+:)*scale-0(?![\w-])/g, "from-nothing");
    for (const match of text.matchAll(/requestAnimationFrame|addEventListener\(\s*["'](?:scroll|pointermove|mousemove)["']|on(?:Scroll|PointerMove|MouseMove)=/g)) {
      const near = text.slice(match.index, match.index + 320);
      const state = /\bset[A-Z]\w*\(/.exec(near);
      if (state && !/^set(Timeout|Interval|Property|Attribute|PointerCapture)\(/.test(state[0])) add("renders-each-frame", file, lineOf(text, match.index), `${match[0]} then ${state[0]}...)`);
    }
  }
  const tally = (key) => [...motion.reduce((map, item) => item[key] === null ? map : map.set(item[key], (map.get(item[key]) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
  return { files: sources.length, motion, times: tally("ms").filter(([ms]) => ms > 0), easings: tally("easing"), reduced, leads };
}

export const LABELS = {
  "missing-variable": "Motion is switched off by an undefined variable",
  "ignores-clicks": "Clicks are ignored while it moves",
  "blocks-the-page": "Full-screen layer may take clicks while it fades",
  "still-there": "Hidden thing may still be clicked or tabbed to",
  "moves-the-page": "Animates size or position, so the page may be laid out again on every frame",
  "renders-each-frame": "May update app state on every frame",
  "no-calm-version": "No version for people who ask for less motion",
  "endless": "Never stops. Past five seconds, decoration needs a way to pause it",
  "fast-loop": "Reduced version makes a loop faster instead of stopping it",
  "slow-start": "Starts slowly, so it feels late",
  "all-properties": "Animates properties nobody chose",
  "from-nothing": "Grows from nothing",
  "kept-transform": "Still counts as transformed after it ends, which can unfix fixed children",
  "waits-for-the-end": "Waits for an animation event, which may never come",
  "repaints": "Repaints on every frame. Matters on big areas, not on a small button",
  "long": "Longer than 320ms, which needs a reason",
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const target = process.argv[2];
  if (!target || !fs.existsSync(target)) {
    console.error("Usage: node motion-scan.mjs <file-or-folder> [--json]");
    process.exit(2);
  }
  const root = path.resolve(target);
  const result = scan(root);
  const base = fs.statSync(root).isDirectory() ? root : path.dirname(root);
  const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (process.argv.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    const list = (pairs, unit = "") => pairs.map(([value, count]) => `${value}${unit} x${count}`).join(", ") || "none";
    console.log(`${count(result.motion.length, "animated part")}, ${count(result.files, "file")} read`);
    console.log(`Times: ${list(result.times, "ms")}`);
    console.log(`Curves: ${list(result.easings)}`);
    console.log(`Reduced motion handled somewhere: ${result.reduced ? "yes" : "no"}`);
    for (const [id, label] of Object.entries(LABELS)) {
      const hits = result.leads.filter((lead) => lead.id === id);
      if (!hits.length) continue;
      console.log(`\n${label} [${id}] ${hits.length}`);
      for (const hit of hits.slice(0, 12)) console.log(`  ${path.relative(base, hit.file)}:${hit.line}  ${hit.found}`);
      if (hits.length > 12) console.log(`  and ${hits.length - 12} more (use --json)`);
    }
    console.log(`\n${count(result.leads.length, "lead")}. A lead is a place to look, not a confirmed fault.`);
  }
}
