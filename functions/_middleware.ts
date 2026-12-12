export const onRequest: PagesFunction = async ({ request, next }) => {
  const url = new URL(request.url);
  if (
    url.hostname === "akshayvijaykhanna.pages.dev" &&
    ["GET", "HEAD"].includes(request.method) &&
    !url.pathname.startsWith("/api/")
  ) {
    url.hostname = "akshayvijaykhanna.dev";
    return new Response(null, {
      status: 301,
      headers: { Location: url.href, "Cache-Control": "public, max-age=3600" },
    });
  }
  return next();
};
