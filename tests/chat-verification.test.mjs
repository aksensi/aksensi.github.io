import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

test("Automatic verification loads the API when the element ID creates a named window property", async () => {
  const source = await readFile("chat/chat.js", "utf8");
  const challenge = source.slice(
    source.indexOf("async function challenge()"),
    source.indexOf("async function ask("),
  );
  const nodes = { "#verification": { hidden: true } };
  let scripts = 0,
    renders = 0;
  const context = {
    window: { turnstile: { nodeType: 1 } },
    config: { turnstileSiteKey: "public-test-key" },
    widget: null,
    verificationPending: false,
    $: (selector) => nodes[selector],
    setStatus: () => {},
    fail: (message) => {
      throw Error(message);
    },
  };
  context.document = {
    createElement: () => ({}),
    head: {
      append(script) {
        scripts++;
        assert(
          script.src.startsWith("https://challenges.cloudflare.com/turnstile/"),
        );
        context.window.turnstile = {
          render(target, options) {
            renders++;
            assert.equal(target, "#turnstile");
            assert.equal(options.appearance, "interaction-only");
            return "widget-test";
          },
        };
        script.onload();
      },
    },
  };
  vm.createContext(context);
  vm.runInContext(challenge, context);
  await context.challenge();
  assert.equal(scripts, 1);
  assert.equal(renders, 1);
  assert.equal(context.widget, "widget-test");
});
