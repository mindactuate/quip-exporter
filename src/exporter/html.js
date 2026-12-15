// HTML helpers: blob (image/attachment) extraction and escaping.

const BLOB_URL = /^(?:https?:\/\/[^/]+)?\/blob\/([^/?#]+)\/([^/?#]+)/;

const EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "image/tiff": "tiff",
  "image/heic": "heic",
  "application/pdf": "pdf",
  "application/zip": "zip",
  "text/plain": "txt",
  "text/csv": "csv",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

export function extensionForContentType(contentType, fallback) {
  const type = String(contentType || "").split(";")[0].trim().toLowerCase();
  return EXTENSIONS[type] || fallback;
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Finds every Quip blob referenced by <img src> or <a href> in `html`, lets
 * `download(ref)` store it and rewrites the reference to the returned local
 * path. A blob referenced several times is downloaded once.
 *
 * @param {string} html
 * @param {(ref: {threadId: string, blobId: string, path: string, kind: "image"|"file", index: number}) => Promise<string|null>} download
 *        returns the relative local path, or null to keep the original URL
 * @returns {Promise<string>} rewritten html
 */
export async function rewriteBlobs(html, download) {
  const doc = new DOMParser().parseFromString(
    `<!doctype html><html><body>${html}</body></html>`,
    "text/html"
  );
  const targets = [
    ...Array.from(doc.querySelectorAll("img[src]"), (el) => ({ el, attr: "src", kind: "image" })),
    ...Array.from(doc.querySelectorAll("a[href]"), (el) => ({ el, attr: "href", kind: "file" })),
  ];

  const done = new Map(); // "thread/blob" -> local path or null
  let index = 0;
  let changed = false;
  for (const { el, attr, kind } of targets) {
    const m = BLOB_URL.exec(el.getAttribute(attr));
    if (!m) {
      continue;
    }
    const key = `${m[1]}/${m[2]}`;
    if (!done.has(key)) {
      done.set(
        key,
        await download({ threadId: m[1], blobId: m[2], path: `blob/${key}`, kind, index: ++index })
      );
    }
    const local = done.get(key);
    if (local) {
      el.setAttribute(attr, local);
      changed = true;
    }
  }
  return changed ? doc.body.innerHTML : html;
}
