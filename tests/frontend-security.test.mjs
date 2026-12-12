import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import {
  approvedTestimonials,
  initials,
  previewText,
} from "../testimonials/core.js";
// DOM doubles execute the actual rendering functions and reject HTML parsing sinks.
// This is a rendering unit test, not a substitute for a browser CSP test.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.text = "";
  }
  set textContent(value) {
    this.text = String(value);
    this.children = [];
  }
  get textContent() {
    return (
      this.text +
      this.children
        .map((x) => (typeof x === "string" ? x : x.textContent))
        .join("")
    );
  }
  set innerHTML(_) {
    throw Error("Unsafe HTML sink");
  }
  set outerHTML(_) {
    throw Error("Unsafe HTML sink");
  }
  insertAdjacentHTML() {
    throw Error("Unsafe HTML sink");
  }
  append(...children) {
    this.children.push(...children);
  }
  setAttribute(key, value) {
    assert(!key.startsWith("on"));
    this.attributes[key] = value;
  }
  addEventListener() {}
}
function documentDouble() {
  const created = [];
  return {
    created,
    createElement(tag) {
      assert(!["script", "iframe", "object", "embed", "svg"].includes(tag));
      const el = new Element(tag);
      created.push(el);
      return el;
    },
    createTextNode(value) {
      return String(value);
    },
  };
}
const payloads = [
  "<img src=x onerror=alert(1)>",
  "</p><script>alert(1)</script>",
  "<svg onload=alert(1)>",
  "javascript:alert(1)",
  "' OR 1=1 --",
];
const chat = await readFile("chat/chat.js", "utf8"),
  cards = await readFile("testimonials/testimonials.js", "utf8");
for (const payload of payloads) {
  test("Chat renders attack text literally: " + payload, () => {
    const document = documentDouble(),
      ctx = vm.createContext({ document });
    vm.runInContext(
      chat.slice(
        chat.indexOf("function textWithBold("),
        chat.indexOf("function append("),
      ),
      ctx,
    );
    const target = new Element("div");
    ctx.textWithBold(target, "**" + payload + "**");
    assert.equal(target.textContent, payload);
    assert(document.created.every((x) => x.tag === "strong"));
  });
  test(
    "Testimonial cards keep author, company and quote attack strings as text: " +
      payload,
    () => {
      const document = documentDouble(),
        ctx = vm.createContext({ document, initials, previewText });
      vm.runInContext(
        cards.slice(
          cards.indexOf("  function element("),
          cards.indexOf("  function update("),
        ),
        ctx,
      );
      const [item] = approvedTestimonials([
        {
          id: "security-unit",
          name: payload,
          designation: payload,
          organization: payload,
          recommendation: payload,
          approved: true,
          linkedinUrl: "javascript:alert(1)",
          recommendationUrl: "data:text/html,<script>alert(1)</script>",
          profileImage: "https://evil.example/x.svg",
        },
      ]);
      const article = ctx.card(item);
      assert(article.textContent.includes(payload));
      assert(!document.created.some((x) => ["a", "img"].includes(x.tag)));
      assert(
        document.created.every(
          (x) => !Object.keys(x.attributes).some((k) => k.startsWith("on")),
        ),
      );
    },
  );
}
