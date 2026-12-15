// File and folder names that are safe on Windows, macOS and Linux and inside ZIP files.

const FORBIDDEN_CHARS = /[<>:"/\\|?*\u0000-\u001F\u007F]/g;
const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
export const MAX_NAME_LENGTH = 80;

/**
 * Turns a Quip title into a file/folder name. Keeps Unicode letters (CJK,
 * Cyrillic, emoji, ...) and spaces; only replaces characters that are not
 * allowed in file names.
 */
export function sanitizeName(raw, fallback = "Untitled") {
  let name = String(raw ?? "")
    .normalize("NFC")
    .replace(FORBIDDEN_CHARS, "_")
    .replace(/\s+/g, " ")
    .trim()
    // no leading/trailing dots or spaces (hidden files, Windows quirks)
    .replace(/^[.\s]+|[.\s]+$/g, "");

  const chars = Array.from(name); // do not cut surrogate pairs (emoji)
  if (chars.length > MAX_NAME_LENGTH) {
    name = chars.slice(0, MAX_NAME_LENGTH).join("").trim();
  }
  if (!name || /^[_\s]+$/.test(name)) {
    name = fallback;
  }
  if (RESERVED_WINDOWS_NAMES.test(name.split(".")[0])) {
    name = `${name}_`;
  }
  return name;
}

/**
 * Hands out names that are unique within a directory (case-insensitive, as on
 * Windows/macOS). A document uses several files (name.html, name.md, ...),
 * so a name is only free if it is free with every suffix.
 */
export class NameRegistry {
  constructor() {
    this.dirs = new Map();
  }

  _set(dir) {
    if (!this.dirs.has(dir)) {
      this.dirs.set(dir, new Set());
    }
    return this.dirs.get(dir);
  }

  /** Marks a name as used without checking (names from an earlier run). */
  reserve(dir, name, suffixes = [""]) {
    const set = this._set(dir);
    suffixes.forEach((s) => set.add((name + s).toLowerCase()));
  }

  /** Returns `wanted`, or `wanted (2)`, `wanted (3)`, ... whichever is free. */
  claim(dir, wanted, suffixes = [""]) {
    const set = this._set(dir);
    let candidate = wanted;
    let i = 2;
    while (suffixes.some((s) => set.has((candidate + s).toLowerCase()))) {
      candidate = `${wanted} (${i++})`;
    }
    this.reserve(dir, candidate, suffixes);
    return candidate;
  }
}

export function joinPath(...parts) {
  return parts.filter((p) => p !== undefined && p !== null && p !== "").join("/");
}
