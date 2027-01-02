// Reads CSS into flat rules with line numbers. No dependencies, no writes.
import fs from "node:fs";
import path from "node:path";

const SKIP = new Set(["node_modules", "dist", "build", "out", "coverage", "vendor", "public/build"]);
const STYLE = new Set([".css", ".scss", ".less", ".pcss"]);
const MARKUP = new Set([".html", ".htm", ".vue", ".svelte", ".astro"]);
const SCRIPT = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs"]);

export function listFiles(target) {
  const found = [];
  const visit = (place) => {
    const info = fs.lstatSync(place);
    if (info.isSymbolicLink()) return;
    if (info.isDirectory()) {
      const name = path.basename(place);
      if (place !== target && (SKIP.has(name) || name.startsWith("."))) return;
      for (const entry of fs.readdirSync(place).sort()) visit(path.join(place, entry));
      return;
    }
    const ext = path.extname(place).toLowerCase();
    if (/\.min\.(css|js)$/.test(place) || info.size > 2_000_000) return;
    const kind = STYLE.has(ext) ? "style" : MARKUP.has(ext) ? "markup" : SCRIPT.has(ext) ? "script" : null;
    if (kind) found.push({ file: place, kind });
  };
  visit(target);
  return found;
}

// Blanks out text but keeps every newline, so line numbers stay true.
const blank = (text) => text.replace(/[^\n]/g, " ");

export function stripComments(css, lineComments = false) {
  let clean = css.replace(/\/\*[\s\S]*?\*\//g, blank);
  if (lineComments) clean = clean.replace(/(^|[^:"'(])\/\/[^\n]*/g, (all, before) => before + blank(all.slice(before.length)));
  return clean;
}

// Keeps only what is inside <style> tags, at its original line.
export function styleBlocks(markup) {
  let out = "";
  let last = 0;
  for (const match of markup.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const start = match.index + match[0].indexOf(">") + 1;
    out += blank(markup.slice(last, start)) + match[1];
    last = start + match[1].length;
  }
  return out + blank(markup.slice(last));
}

const splitOutside = (text, mark) => {
  const parts = [];
  let depth = 0;
  let quote = "";
  let from = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) {
      if (c === quote && text[i - 1] !== "\\") quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth += 1;
    else if (c === ")") depth -= 1;
    else if (c === mark && depth === 0) {
      parts.push(text.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(text.slice(from));
  return parts;
};
export const splitList = (text) => splitOutside(text, ",").map((part) => part.trim()).filter(Boolean);

/** @returns {{selector: string, line: number, context: string[], declarations: {prop: string, value: string, line: number}[]}[]} */
export function parseRules(css) {
  const rules = [];
  const stack = [];
  let buffer = "";
  let bufferLine = 1;
  let line = 1;
  let depth = 0;
  let quote = "";
  const declare = () => {
    const text = buffer.trim();
    const colon = text.indexOf(":");
    const open = stack.at(-1);
    if (open && colon > 0 && !text.startsWith("@")) {
      const prop = text.slice(0, colon).trim();
      open.declarations.push({
        prop: prop.startsWith("--") ? prop : prop.toLowerCase(),
        value: text.slice(colon + 1).replace(/\s*!important$/i, "").trim().replace(/\s+/g, " "),
        line: bufferLine,
      });
    }
    buffer = "";
  };
  for (const c of css) {
    if (!buffer.trim() && c.trim()) bufferLine = line;
    if (quote) {
      if (c === quote) quote = "";
      buffer += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      buffer += c;
    } else if (c === "(" || c === ")") {
      depth = Math.max(0, depth + (c === "(" ? 1 : -1));
      buffer += c;
    } else if (c === "{" && depth === 0) {
      const header = buffer.trim().replace(/\s+/g, " ");
      const rule = { selector: header, line: bufferLine, context: stack.map((open) => open.selector), declarations: [] };
      rules.push(rule);
      stack.push(rule);
      buffer = "";
    } else if (c === "}" && depth === 0) {
      declare();
      stack.pop();
    } else if (c === ";" && depth === 0) declare();
    else buffer += c;
    if (c === "\n") line += 1;
  }
  return rules;
}

// A nested rule's own selector joined to the ones around it, without at-rules.
export const fullSelector = (rule) => [...rule.context, rule.selector].filter((part) => !part.startsWith("@")).join(" ");
export const atRules = (rule) => [...rule.context, rule.selector].filter((part) => part.startsWith("@")).join(" ");

export function readSources(target) {
  return listFiles(target).map(({ file, kind }) => {
    const text = fs.readFileSync(file, "utf8");
    const css = kind === "style" ? text : kind === "markup" ? styleBlocks(text) : "";
    const loose = /\.(scss|less)$/.test(file);
    return { file, kind, text, rules: css.trim() ? parseRules(stripComments(css, loose)) : [] };
  });
}

export const lineOf = (text, index) => text.slice(0, index).split("\n").length;
