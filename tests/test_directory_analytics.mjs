import test from "node:test";
import assert from "node:assert/strict";
import { injectAnalytics, ANALYTICS_ID } from "../scripts/build-directory-site.mjs";

test("adds one cookieless tag, limited to the production host", () => {
  const once = injectAnalytics("<html><head></head><body></body></html>");
  assert.equal(once.split('data-analytics="ga4"').length, 2);
  assert.ok(once.includes(ANALYTICS_ID));
  assert.ok(once.includes('client_storage:"none"'));
  assert.ok(once.includes('location.hostname!=="suedeai.directory"'));
  assert.equal(injectAnalytics(once), once);
});

test("leaves fragments without a head alone", () => {
  assert.equal(injectAnalytics("<p>x</p>"), "<p>x</p>");
});
