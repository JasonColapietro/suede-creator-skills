import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ownContent, sameOwnContent } from "../scripts/directory/metadata.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = fs.readFileSync(path.join(ROOT, "docs/directory/anthropics/skills/algorithmic-art/index.html"), "utf8");

// What a first-party intake does to a third-party listing: a new dataset
// snapshot rewrites the report version and the snapshot id, nothing else.
const reshuffled = page
  .replace(/Report version <code>[0-9a-f]{12}<\/code>/, "Report version <code>000000000000</code>")
  .replace(/(Snapshot%3A\+\d{4}-\d{2}-\d{2}\+%28)[0-9a-f]{32}/, "$1" + "f".repeat(32));

test("fixture carries both snapshot identifiers", () => {
  assert.notEqual(reshuffled, page);
  assert.match(page, /Report version <code>[0-9a-f]{12}<\/code>/);
  assert.match(page, /Snapshot%3A\+\d{4}-\d{2}-\d{2}\+%28[0-9a-f]{32}%29/);
});

test("a new snapshot id alone keeps the page's date", () => {
  assert.equal(sameOwnContent(page, reshuffled), true);
});

test("a change a reader sees still moves the date", () => {
  assert.equal(sameOwnContent(page, page.replace(/<h1([^>]*)>/, "<h1$1>Changed ")), false);
  assert.equal(sameOwnContent(page, page.replace(/<title>[^<]*/, "<title>Changed")), false);
});

test("a page without <main> never keeps a date by accident", () => {
  assert.equal(ownContent("<html><title>x</title></html>"), null);
  assert.equal(sameOwnContent("<title>x</title>", "<title>x</title>"), false);
});
