import test from "node:test";
import assert from "node:assert/strict";
import { GeminiProvider } from "../worker/src/provider.ts";
test("Gemini adapter sends one bounded request without tools", async () => {
  let calls = 0;
  const provider = new GeminiProvider(
    {
      GEMINI_API_KEY: "test-only",
      GEMINI_MODEL: "configured-model",
      MAX_OUTPUT_TOKENS: "400",
      MODEL_TIMEOUT_MS: "15000",
    },
    async (url, init) => {
      calls++;
      assert.equal(
        url,
        "https://generativelanguage.googleapis.com/v1beta/models/configured-model:generateContent",
      );
      const body = JSON.parse(init.body);
      assert.equal(body.contents.length, 1);
      assert.equal(body.contents[0].role, "user");
      assert.equal(body.generationConfig.maxOutputTokens, 400);
      assert.equal(body.tools, undefined);
      assert.equal(body.generationConfig.candidateCount, 1);
      assert.equal(init.headers["x-goog-api-key"], "test-only");
      return Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ text: '{"status":"answered"}' }] },
          },
        ],
        usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 10 },
      });
    },
  );
  const r = await provider.generate({
    message: "Question",
    topic: "",
    records: [],
    sourceIds: [],
  });
  assert.equal(calls, 1);
  assert.equal(r.inputTokens, 40);
});
test("Gemini error never auto retries", async () => {
  let calls = 0;
  const p = new GeminiProvider(
    { GEMINI_API_KEY: "test-only", GEMINI_MODEL: "configured-model" },
    async () => {
      calls++;
      return new Response("do not expose", { status: 429 });
    },
  );
  await assert.rejects(() =>
    p.generate({ message: "Q", topic: "", records: [], sourceIds: [] }),
  );
  assert.equal(calls, 1);
});

test("Gemini transport is called without a provider-instance receiver and trims pasted key whitespace", async () => {
  let called = false;
  const provider = new GeminiProvider(
    { GEMINI_API_KEY: "  test-key  ", GEMINI_MODEL: "configured-model" },
    async function (url, init) {
      assert.equal(this, undefined);
      assert.equal(init.headers["x-goog-api-key"], "test-key");
      called = true;
      return Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: { parts: [{ text: '{"status":"answered"}' }] },
          },
        ],
      });
    },
  );
  await provider.generate({
    message: "Question",
    topic: "",
    records: [],
    sourceIds: [],
  });
  assert(called);
});
