export function injectAppVersion(html, version) {
  const safeVersion = String(version || "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

  if (!safeVersion) throw new Error("APP_VERSION is missing");

  // Match the span by its stable id; HTML comment markers may be removed by asset processing.
  const slot = /(<span\b(?=[^>]*\bid=["']app-version["'])[^>]*>)[\s\S]*?(<\/span>)/i;
  if (!slot.test(html)) throw new Error("Website version slot is missing from index.html");
  return html.replace(slot, "$1" + safeVersion + "$2");
}
