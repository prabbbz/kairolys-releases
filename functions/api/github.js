const OWNER = "prabbbz";
const REPO = "kairolys-releases";
const API_BASE = `https://api.github.com/repos/${OWNER}/${REPO}`;
const CACHE_TTL_SECONDS = 300;

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function normalizePath(rawPath) {
  if (!rawPath) return "";
  if (rawPath.includes("\\") || rawPath.includes("//") || rawPath.includes("#")) {
    throw new Error("Invalid GitHub API path.");
  }

  const parsed = new URL(rawPath, "https://kairolys-proxy.invalid");
  if (parsed.origin !== "https://kairolys-proxy.invalid") {
    throw new Error("External API URLs are not allowed.");
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(parsed.pathname);
  } catch {
    throw new Error("Invalid encoded path.");
  }
  if (decodedPath.includes("..") || decodedPath.includes("\\")) {
    throw new Error("Path traversal is not allowed.");
  }

  const allowed = decodedPath === "/" || decodedPath === "/releases" || decodedPath === "/contents" || decodedPath.startsWith("/contents/");
  if (!allowed) throw new Error("This GitHub API endpoint is not allowed.");

  const allowedQuery = new URLSearchParams();
  for (const key of ["ref", "per_page", "page"]) {
    const value = parsed.searchParams.get(key);
    if (value !== null) allowedQuery.set(key, value);
  }
  if (allowedQuery.has("per_page")) {
    const n = Number(allowedQuery.get("per_page"));
    allowedQuery.set("per_page", String(Number.isFinite(n) ? Math.min(20, Math.max(1, Math.floor(n))) : 20));
  }

  return `${decodedPath === "/" ? "" : decodedPath}${allowedQuery.size ? `?${allowedQuery.toString()}` : ""}`;
}

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.GITHUB_TOKEN) {
    return json({ message: "GITHUB_TOKEN is not configured as a Cloudflare Pages Secret." }, 503);
  }

  const requestUrl = new URL(request.url);
  let path;
  try {
    path = normalizePath(requestUrl.searchParams.get("path") || "");
  } catch (error) {
    return json({ message: error.message }, 400);
  }

  const cacheKeyUrl = new URL("/__kairolys_github_cache", requestUrl.origin);
  cacheKeyUrl.searchParams.set("path", path);
  const cacheKey = new Request(cacheKeyUrl.toString(), { method: "GET" });
  const cache = caches.default;

  try {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set("X-Kairolys-Cache", "HIT");
      return new Response(cached.body, { status: cached.status, headers });
    }
  } catch {
    // Continue without cache if the Cache API is unavailable in this runtime.
  }

  const target = `${API_BASE}${path}`;
  let upstream;
  try {
    upstream = await fetch(target, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "Kairolys-Release-Sync",
      },
    });
  } catch {
    return json({ message: "Could not connect to GitHub API." }, 502);
  }

  const headers = new Headers({
    "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8",
    "Cache-Control": upstream.ok ? `public, max-age=${CACHE_TTL_SECONDS}, s-maxage=${CACHE_TTL_SECONDS}` : "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Kairolys-Cache": "MISS",
  });
  for (const header of ["X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset", "Retry-After"]) {
    const value = upstream.headers.get(header);
    if (value) headers.set(header, value);
  }

  const response = new Response(upstream.body, { status: upstream.status, headers });
  if (upstream.ok) {
    try {
      const cacheResponse = response.clone();
      context.waitUntil(cache.put(cacheKey, cacheResponse));
    } catch {
      // A cache write failure must not break the live API response.
    }
  }
  return response;
}
