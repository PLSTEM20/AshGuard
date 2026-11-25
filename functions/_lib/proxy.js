// Same-origin proxy from Cloudflare Pages to the separately hosted AshGuard API.
// The browser never needs the API host, and the session cookie stays scoped to
// the Pages deployment.

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "content-encoding",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function jsonResponse(status, message) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8",
    },
  });
}

function resolveApiOrigin(env) {
  const configured = String(env.API_ORIGIN || "").trim().replace(/\/+$/, "");
  if (!configured) {
    throw new Error(
      "This deployment is not connected to an AshGuard API. Set API_ORIGIN in the Pages project.",
    );
  }

  let origin;
  try {
    origin = new URL(configured);
  } catch {
    throw new Error("API_ORIGIN must be a full URL, for example https://api.example.com.");
  }

  if (origin.username || origin.password || origin.search || origin.hash) {
    throw new Error("API_ORIGIN must not contain credentials, a query string, or a fragment.");
  }
  if (origin.pathname !== "/" && origin.pathname !== "") {
    throw new Error("API_ORIGIN must be an origin only, without a path.");
  }

  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if (origin.protocol !== "https:" && !(origin.protocol === "http:" && isLoopback)) {
    throw new Error("API_ORIGIN must use HTTPS, except when connecting to a local API.");
  }

  return origin.origin;
}

export async function proxyToApi(context) {
  let apiOrigin;
  try {
    apiOrigin = resolveApiOrigin(context.env);
  } catch (error) {
    return jsonResponse(503, error instanceof Error ? error.message : "The API proxy is not configured.");
  }

  const incomingUrl = new URL(context.request.url);
  const targetUrl = `${apiOrigin}${incomingUrl.pathname}${incomingUrl.search}`;

  const requestHeaders = new Headers(context.request.headers);
  requestHeaders.delete("host");
  requestHeaders.delete("content-length");
  requestHeaders.set("x-forwarded-host", incomingUrl.host);
  requestHeaders.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));

  const init = {
    method: context.request.method,
    headers: requestHeaders,
    redirect: "manual",
  };

  if (context.request.method !== "GET" && context.request.method !== "HEAD") {
    init.body = await context.request.arrayBuffer();
  }

  let upstream;
  try {
    upstream = await fetch(targetUrl, init);
  } catch {
    return jsonResponse(
      502,
      "AshGuard could not reach its API. Please try again shortly.",
    );
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (HOP_BY_HOP_HEADERS.has(key) || key === "set-cookie") return;
    responseHeaders.append(key, value);
  });

  // Preserve each session cookie individually instead of combining them.
  const setCookies =
    typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  if (setCookies.length > 0) {
    for (const cookie of setCookies) responseHeaders.append("set-cookie", cookie);
  } else {
    const combinedCookie = upstream.headers.get("set-cookie");
    if (combinedCookie) responseHeaders.append("set-cookie", combinedCookie);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
