interface Env {
  PORTFOLIO_API: Fetcher;
}
function secureAPI(response: Response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set(
    "Content-Security-Policy",
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Strict-Transport-Security", "max-age=31536000");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.PORTFOLIO_API)
    return secureAPI(
      Response.json(
        {
          status: "error",
          error: {
            code: "AI_UNAVAILABLE",
            message:
              "Live AI answers are not connected. Quick questions and the portfolio are still available.",
          },
        },
        { status: 503 },
      ),
    );
  const path = new URL(request.url).pathname;
  if (
    ![
      "/api/health",
      "/api/status",
      "/api/session",
      "/api/chat",
      "/api/reset",
      "/api/recommendations",
      "/api/recommendation-review",
      "/api/public-recommendations",
    ].includes(path)
  )
    return secureAPI(
      Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 }),
    );
  const headers = new Headers(request.headers);
  // Only this private service binding may set geographic/IP metadata.
  headers.set("X-Portfolio-Country", String(request.cf?.country || ""));
  headers.set("X-Portfolio-IP", request.headers.get("CF-Connecting-IP") || "");
  try {
    return secureAPI(
      await env.PORTFOLIO_API.fetch(new Request(request, { headers })),
    );
  } catch {
    return secureAPI(
      Response.json(
        {
          error: {
            code: "SERVICE_UNAVAILABLE",
            message:
              "This service is temporarily unavailable. Please try again.",
          },
        },
        { status: 503 },
      ),
    );
  }
};
