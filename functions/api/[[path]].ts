interface Env {
  PORTFOLIO_API: Fetcher;
}
export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.PORTFOLIO_API)
    return Response.json(
      {
        status: "error",
        error: {
          code: "AI_UNAVAILABLE",
          message:
            "Live AI answers are not connected. Quick questions and the portfolio are still available.",
        },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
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
    return new Response("Not found", { status: 404 });
  const headers = new Headers(request.headers);
  // Only this private service binding may set geographic/IP metadata.
  headers.set("X-Portfolio-Country", String(request.cf?.country || ""));
  headers.set("X-Portfolio-IP", request.headers.get("CF-Connecting-IP") || "");
  return env.PORTFOLIO_API.fetch(new Request(request, { headers }));
};
