import JSZip from "jszip";

// All writers take paths relative to the export root, separated by "/".

/** Collects everything in a ZIP in memory (works in every browser). */
export class ZipWriter {
  constructor(rootName) {
    this.rootName = rootName;
    this.zip = new JSZip();
    this.supportsResume = false;
  }

  async write(path, data) {
    this.zip.file(`${this.rootName}/${path}`, data, { binary: typeof data !== "string" });
  }

  async readText() {
    return null;
  }

  generate() {
    return this.zip.generateAsync({ type: "blob" });
  }
}

/**
 * Writes straight into a folder on disk (File System Access API, Chrome/Edge).
 * Nothing is kept in memory, and an interrupted export can be continued.
 */
export class DirectoryWriter {
  constructor(dirHandle) {
    this.root = dirHandle;
    this.supportsResume = true;
    this.dirCache = new Map();
  }

  static isSupported() {
    return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
  }

  async _dir(segments, create) {
    let dir = this.root;
    let key = "";
    for (const name of segments) {
      key += `/${name}`;
      if (this.dirCache.has(key)) {
        dir = this.dirCache.get(key);
        continue;
      }
      dir = await dir.getDirectoryHandle(name, { create });
      this.dirCache.set(key, dir);
    }
    return dir;
  }

  async write(path, data) {
    const segments = path.split("/");
    const name = segments.pop();
    const dir = await this._dir(segments, true);
    const file = await dir.getFileHandle(name, { create: true });
    const writable = await file.createWritable();
    try {
      await writable.write(data);
    } finally {
      await writable.close();
    }
  }

  async readText(path) {
    try {
      const segments = path.split("/");
      const name = segments.pop();
      const dir = await this._dir(segments, false);
      const file = await (await dir.getFileHandle(name)).getFile();
      return await file.text();
    } catch {
      return null;
    }
  }
}

/** For tests. */
export class MemoryWriter {
  constructor({ supportsResume = true } = {}) {
    this.files = new Map();
    this.supportsResume = supportsResume;
  }

  async write(path, data) {
    this.files.set(path, data);
  }

  async readText(path) {
    const data = this.files.get(path);
    return typeof data === "string" ? data : null;
  }
}
