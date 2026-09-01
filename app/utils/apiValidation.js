import "server-only";

export async function readJsonBody(req, { maxBytes = 64 * 1024 } = {}) {
  const text = await req.text();
  if (!text || text.trim() === "") {
    throw new Error("Empty request body");
  }

  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    const error = new Error("Request body too large");
    error.status = 413;
    throw error;
  }

  try {
    return JSON.parse(text);
  } catch {
    const error = new Error("Invalid JSON in request body");
    error.status = 400;
    throw error;
  }
}

export function isValidId(value, { prefix, maxLength = 128 } = {}) {
  if (typeof value !== "string" || value.length < 1 || value.length > maxLength) {
    return false;
  }

  if (prefix && !value.startsWith(prefix)) {
    return false;
  }

  return /^[A-Za-z0-9_-]+$/.test(value);
}

export function toSafeText(value, maxLength = 4000) {
  if (value == null) return null;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.slice(0, maxLength);
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
