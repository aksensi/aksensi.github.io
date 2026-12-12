import { SYSTEM_PROMPT } from "./prompt.ts";
export interface ProviderRequest {
  message: string;
  topic: string;
  records: Record<string, unknown>[];
  sourceIds: string[];
}
export interface ProviderResult {
  value: unknown;
  inputTokens: number;
  outputTokens: number;
}
export interface AIProvider {
  generate(input: ProviderRequest): Promise<ProviderResult>;
}
export class GeminiProvider implements AIProvider {
  env: Record<string, string>;
  send: typeof fetch;
  constructor(env: Record<string, string>, send: typeof fetch = fetch) {
    this.env = env;
    this.send = send;
  }
  async generate(input: ProviderRequest): Promise<ProviderResult> {
    const schema = {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: [
            "answered",
            "out_of_scope",
            "insufficient_information",
            "clarification_required",
            "restricted",
          ],
        },
        answer: { type: "string" },
        sourceIds: { type: "array", items: { type: "string" } },
        suggestedQuestions: { type: "array", items: { type: "string" } },
      },
      required: ["status", "answer", "sourceIds", "suggestedQuestions"],
      additionalProperties: false,
    };
    const body = {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: JSON.stringify({
                question: input.message,
                verifiedTopic: input.topic,
                approvedRecords: input.records,
                allowedSourceIds: input.sourceIds,
              }),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: Number(this.env.MAX_OUTPUT_TOKENS || 400),
        candidateCount: 1,
        responseMimeType: "application/json",
        responseJsonSchema: schema,
      },
    };
    const send = this.send;
    const upstream = await send(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.env.GEMINI_MODEL)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.env.GEMINI_API_KEY.trim(),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(Number(this.env.MODEL_TIMEOUT_MS || 15000)),
      },
    );
    if (!upstream.ok)
      throw Error(
        upstream.status === 429 ? "PROVIDER_LIMIT" : "PROVIDER_UNAVAILABLE",
      );
    const raw = await upstream.text();
    if (raw.length > 24000) throw Error("OUTPUT_LENGTH");
    const data = JSON.parse(raw),
      candidate = data.candidates?.[0];
    if (candidate?.finishReason !== "STOP" || !candidate.content?.parts?.length)
      throw Error("OUTPUT_INVALID");
    const text = candidate.content.parts
      .filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought)
      .map((p: { text: string }) => p.text)
      .join("");
    return {
      value: JSON.parse(text),
      inputTokens: data.usageMetadata?.promptTokenCount || 0,
      outputTokens: data.usageMetadata?.candidatesTokenCount || 0,
    };
  }
}
