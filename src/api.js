const DIRECT_BACKEND =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function parseJsonSafe(res) {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    const err = new Error(
      text.trim().startsWith("<") ? "HTML_FALLBACK" : text || "Invalid response"
    );
    err.isHtmlFallback = true;
    throw err;
  }
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function apiRequest(path, options = {}) {
  // 1. Try relative URL (same-origin on Render or CRA proxy in dev)
  try {
    const res = await fetchWithTimeout(path, options);
    return await parseJsonSafe(res);
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Request timed out. Please try again.");
    }
    if (!err.isHtmlFallback && err.status) {
      throw err;
    }
  }

  // 2. Fallback to direct backend port 5000 when local proxy is inactive
  if (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  ) {
    try {
      const res = await fetchWithTimeout(`${DIRECT_BACKEND}${path}`, options);
      return await parseJsonSafe(res);
    } catch (err) {
      if (err.status) throw err;
    }
  }

  throw new Error(
    "Unable to reach the backend server. Please verify the server is running."
  );
}
