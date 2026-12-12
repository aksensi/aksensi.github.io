import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const init = await readFile("shared/theme-init.js", "utf8"),
  controller = await readFile("shared/theme.js", "utf8");
function page(store, blocked = false) {
  const handlers = {},
    root = { dataset: { theme: "dark" } },
    palette = {
      value: "",
      addEventListener: (event, fn) => (handlers[event] = fn),
    },
    toggle = {
      setAttribute: (key, value) => (handlers[key] = value),
      addEventListener: (_, fn) => (handlers.toggle = fn),
    };
  const document = {
    documentElement: root,
    querySelector: (selector) =>
      selector === ".palette-select"
        ? palette
        : selector === ".theme-toggle"
          ? toggle
          : null,
  };
  const localStorage = {
    getItem: (key) => {
      if (blocked) throw Error("Storage blocked");
      return store.get(key);
    },
    setItem: (key, value) => {
      if (blocked) throw Error("Storage blocked");
      store.set(key, value);
    },
  };
  vm.runInNewContext(init + controller, { document, localStorage });
  return { root, palette, handlers };
}
for (const color of ["green", "gray", "red", "blue", "purple", "orange"])
  test(
    "Palette survives page navigation and light/dark switching: " + color,
    () => {
      const store = new Map(),
        first = page(store);
      first.palette.value = color;
      first.handlers.change();
      assert.equal(first.root.dataset.palette, color);
      first.handlers.toggle();
      assert.equal(first.root.dataset.theme, "light");
      assert.equal(first.root.dataset.palette, color);
      const next = page(store);
      assert.equal(next.palette.value, color);
      assert.equal(next.root.dataset.palette, color);
      assert.equal(next.root.dataset.theme, "light");
      next.handlers.toggle();
      assert.equal(next.root.dataset.theme, "dark");
      assert.equal(next.root.dataset.palette, color);
    },
  );
test("Controls still work when browser storage is unavailable", () => {
  const first = page(new Map(), true);
  first.palette.value = "orange";
  first.handlers.change();
  first.handlers.toggle();
  assert.equal(first.root.dataset.palette, "orange");
  assert.equal(first.root.dataset.theme, "light");
});
test("Every page and chat import use the same versioned theme module, with revalidating legacy assets", async () => {
  for (const file of [
    "index.html",
    "portfolio.html",
    "outside.html",
    "testimonials.html",
    "privacy.html",
    "review.html",
  ]) {
    const html = await readFile(file, "utf8");
    assert(html.includes("/shared/theme-init.js?v=palette-4"));
    assert(html.includes("/shared/theme.js?v=palette-4"));
    assert(html.includes("refinement.css?v=palette-4"));
  }
  const chat = await readFile("chat/chat.js", "utf8");
  assert(chat.includes("../shared/theme.js?v=palette-4"));
  const html = await readFile("index.html", "utf8");
  assert(html.includes("/chat/chat.js?v=palette-4"));
  assert(
    (await readFile("portfolio.html", "utf8")).includes("app.js?v=palette-4"),
  );
  assert(
    (await readFile("outside.html", "utf8")).includes("outside.js?v=palette-4"),
  );
  const headers = await readFile("_headers", "utf8");
  for (const asset of [
    "/shared/*",
    "/chat/*",
    "/app.js",
    "/outside.js",
    "/refinement.css",
  ])
    assert(headers.includes(asset + "\n  Cache-Control: no-cache"));
});
