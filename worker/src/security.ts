export class AppError extends Error {
  code: string;
  http: number;
  constructor(code: string, http = 400) {
    super(code);
    this.code = code;
    this.http = http;
  }
}
const enc = new TextEncoder();
export async function digest(s: string) {
  return [
    ...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
function b64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}
function from64(s: string) {
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
}
async function key(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
export async function keyedHash(secret: string, text: string) {
  return b64(
    new Uint8Array(
      await crypto.subtle.sign("HMAC", await key(secret), enc.encode(text)),
    ),
  );
}
export async function signSession(
  secret: string,
  id: string,
  now = Date.now(),
) {
  const value = b64(
    enc.encode(
      JSON.stringify({
        id,
        iat: now,
        exp: now + 1800000,
        purpose: "portfolio-chat",
        v: 1,
      }),
    ),
  );
  return value + "." + (await keyedHash(secret, value));
}
export async function verifySession(
  secret: string,
  token: string,
  now = Date.now(),
) {
  try {
    if (token.length > 1024) return null;
    const [payload, signature, ...extra] = token.split(".");
    if (extra.length || !payload || !signature) return null;
    if (
      !(await crypto.subtle.verify(
        "HMAC",
        await key(secret),
        from64(signature),
        enc.encode(payload),
      ))
    )
      return null;
    const v = JSON.parse(new TextDecoder().decode(from64(payload)));
    return v.v === 1 &&
      v.purpose === "portfolio-chat" &&
      typeof v.id === "string" &&
      /^[a-f0-9-]{36}$/.test(v.id) &&
      v.iat <= now &&
      v.exp > now &&
      v.exp - v.iat === 1800000
      ? v
      : null;
  } catch {
    return null;
  }
}
export async function readBody(request: Request, fields: string[], max = 8192) {
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") || "",
    )
  )
    throw new AppError("CONTENT_TYPE", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("INVALID_REQUEST");
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new AppError("BODY_TOO_LARGE", 413);
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const p of parts) {
    bytes.set(p, offset);
    offset += p.length;
  }
  let value;
  try {
    value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes),
    );
  } catch {
    throw new AppError("INVALID_REQUEST");
  }
  if (
    !value ||
    Array.isArray(value) ||
    typeof value !== "object" ||
    Object.keys(value).some((k) => !fields.includes(k))
  )
    throw new AppError("INVALID_REQUEST");
  return value;
}
export const sessionCookie = (token: string) =>
  `__Host-portfolio-session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=1800`;
export const getCookie = (request: Request) =>
  request.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)__Host-portfolio-session=([^;]+)/)?.[1] || "";
