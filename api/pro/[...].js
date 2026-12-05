import app from "../../server/index.js";

export default function handler(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const route = requestUrl.searchParams.get("__route");
  if (route) {
    requestUrl.searchParams.delete("__route");
    const query = requestUrl.searchParams.toString();
    req.url = `/api/pro/${route}${query ? `?${query}` : ""}`;
  }
  return app(req, res);
}
