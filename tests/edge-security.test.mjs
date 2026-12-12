import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].ts";
function assertHeaders(response) {
  assert.equal(response.headers.get("X-Frame-Options"), "DENY");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
  assert.match(
    response.headers.get("Content-Security-Policy"),
    /default-src 'none'/,
  );
  assert.match(
    response.headers.get("Content-Security-Policy"),
    /frame-ancestors 'none'/,
  );
  assert.equal(
    response.headers.get("Strict-Transport-Security"),
    "max-age=31536000",
  );
}
for (const status of [200, 400, 401, 403, 429, 503])
  test("Pages proxy hardens API responses: " + status, async () => {
    const r = await onRequest({
      request: new Request("https://portfolio.test/api/chat"),
      env: {
        PORTFOLIO_API: {
          fetch: async () =>
            Response.json(
              { ok: false },
              {
                status,
                headers: { "Set-Cookie": "test=cookie; Secure; HttpOnly" },
              },
            ),
        },
      },
    });
    assert.equal(r.status, status);
    assert.equal(r.headers.get("Set-Cookie"), "test=cookie; Secure; HttpOnly");
    assertHeaders(r);
  });
test("Unknown API routes and missing private binding have the same security headers", async () => {
  let calls = 0;
  const env = {
    PORTFOLIO_API: {
      fetch: () => {
        calls++;
        throw Error("must not forward");
      },
    },
  };
  const missing = await onRequest({
    request: new Request("https://portfolio.test/api/health"),
    env: {},
  });
  assert.equal(missing.status, 503);
  assertHeaders(missing);
  const unknown = await onRequest({
    request: new Request("https://portfolio.test/api/internal-admin"),
    env,
  });
  assert.equal(unknown.status, 404);
  assertHeaders(unknown);
  assert.equal(calls, 0);
});
test("Client-supplied IP and country metadata cannot cross the private binding", async () => {
  const request = new Request("https://portfolio.test/api/chat", {
    headers: {
      "X-Portfolio-IP": "spoofed",
      "X-Portfolio-Country": "GB",
      "CF-Connecting-IP": "192.0.2.9",
    },
  });
  Object.defineProperty(request, "cf", { value: { country: "US" } });
  await onRequest({
    request,
    env: {
      PORTFOLIO_API: {
        fetch: async (r) => {
          assert.equal(r.headers.get("X-Portfolio-IP"), "192.0.2.9");
          assert.equal(r.headers.get("X-Portfolio-Country"), "US");
          return Response.json({ ok: true });
        },
      },
    },
  });
});

test("Private binding exceptions return a hardened safe error without internal details", async () => {
  const r = await onRequest({
    request: new Request("https://portfolio.test/api/chat"),
    env: {
      PORTFOLIO_API: {
        fetch: async () => {
          throw Error("private secret detail");
        },
      },
    },
  });
  assert.equal(r.status, 503);
  assertHeaders(r);
  assert(!(await r.text()).includes("private secret detail"));
});
