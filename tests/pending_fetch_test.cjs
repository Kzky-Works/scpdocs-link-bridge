const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const { webcrypto } = require("node:crypto");
const source = fs.readFileSync(path.join(__dirname, "..", "bridge.js"), "utf8");

async function pendingRoute(fallback) {
  const elements = new Map();
  for (const id of ["status", "detail", "eyebrow", "open-app", "open-web", "open-store", "languages", "languages-title", "language-links"]) {
    elements.set("#" + id, { hidden: true, childElementCount: 0, replaceChildren() {}, append() {} });
  }
  const id = "a3ecd8849da128f3d092c004";
  const search = "?id=" + id + "&source=" + Buffer.from(fallback).toString("base64url");
  let requested;
  const requestStarted = new Promise(resolve => { requested = resolve; });
  vm.runInNewContext(source, {
    crypto: webcrypto, TextEncoder, URL, URLSearchParams, atob, btoa,
    document: { documentElement: {}, querySelector: id => elements.get(id), createElement: () => ({}) },
    navigator: { language: "en-US", languages: ["en-US"] },
    window: { location: { search } },
    fetch: () => { requested(); return new Promise(() => {}); }
  });
  await requestStarted;
  return elements;
}

test("verified wiki fallback is available while route request stays pending", async () => {
  const e = await pendingRoute("https://scp-wiki.wikidot.com/scp-173");
  assert.equal(e.get("#open-app").hidden, false);
  assert.equal(e.get("#open-web").hidden, false);
  assert.equal(e.get("#open-web").href, "https://scp-wiki.wikidot.com/scp-173");
});
test("mismatched official fallback stays hidden while request is pending", async () => {
  const e = await pendingRoute("https://scp-wiki.wikidot.com/scp-096");
  assert.equal(e.get("#open-web").hidden, true);
  assert.equal(e.get("#open-web").href, undefined);
});
test("unapproved host fallback stays hidden while request is pending", async () => {
  const e = await pendingRoute("https://example.invalid/scp-173");
  assert.equal(e.get("#open-web").hidden, true);
  assert.equal(e.get("#open-web").href, undefined);
});
