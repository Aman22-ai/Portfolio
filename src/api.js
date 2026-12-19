const DIRECT_BACKEND =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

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
  // 1. Try relative URL (uses CRA proxy in dev)
  try {
    const res = await fetch(path, options);
    return await parseJsonSafe(res);
  } catch (err) {
    // If CRA proxy wasn't loaded (e.g. old dev server) and returned HTML, retry direct backend URL
    if (!err.isHtmlFallback && err.status) {
      throw err;
    }
  }

  // 2. Fallback to direct backend port 5000
  try {
    const res = await fetch(`${DIRECT_BACKEND}${path}`, options);
    return await parseJsonSafe(res);
  } catch (err) {
    if (err.status) throw err;
    throw new Error(
      "Backend server is not running on port 5000. Please stop your terminal (Ctrl+C) and run npm start again."
    );
  }
}
