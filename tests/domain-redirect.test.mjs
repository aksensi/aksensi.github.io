import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/_middleware.ts";
for (const method of ["GET", "HEAD"])
  test(
    "Old public pages redirect with path and query preserved: " + method,
    async () => {
      const r = await onRequest({
        request: new Request(
          "https://akshayvijaykhanna.pages.dev/recommend?source=shared",
          { method },
        ),
        next() {
          throw Error("Redirect expected");
        },
      });
      assert.equal(r.status, 301);
      assert.equal(
        r.headers.get("Location"),
        "https://akshayvijaykhanna.dev/recommend?source=shared",
      );
    },
  );
for (const [url, method] of [
  ["https://akshayvijaykhanna.dev/recommend", "GET"],
  ["https://preview.akshayvijaykhanna.pages.dev/recommend", "GET"],
  ["https://akshayvijaykhanna.pages.dev/api/recommendations", "POST"],
  ["https://akshayvijaykhanna.pages.dev/api/status", "GET"],
])
  test(
    "Owned primary, preview or compatibility API continues: " +
      url +
      " " +
      method,
    async () => {
      const expected = new Response("Continue");
      const r = await onRequest({
        request: new Request(url, { method }),
        next: () => expected,
      });
      assert.equal(r, expected);
    },
  );
