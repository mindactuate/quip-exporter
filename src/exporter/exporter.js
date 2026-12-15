import TurndownService from "turndown";
import { gfm } from "@joplin/turndown-plugin-gfm";
import { NameRegistry, sanitizeName, joinPath } from "./names";
import { rewriteBlobs, escapeHtml, extensionForContentType } from "./html";
import { messagesToMarkdown } from "./comments";
import { QuipApiError } from "./quipClient";

export const STATE_PATH = ".quip-exporter/state.json";
export const REPORT_PATH = "_export-report.md";

// every file a document can produce; its name must be free with each suffix
const DOC_SUFFIXES = [".html", ".md", ".docx", ".xlsx", ".pdf", ".comments.md", "_files"];

const FOLDER_BATCH = 50;
const THREAD_BATCH = 100; // documented maximum of GET /2/threads/?ids=
const MESSAGE_PAGE = 100; // documented maximum of GET /1/messages/{id}?count=

// What to download in addition to HTML/Markdown, by thread type
const BINARY_EXPORTS = {
  document: { path: "export/docx", ext: ".docx", label: "docx" },
  spreadsheet: { path: "export/xlsx", ext: ".xlsx", label: "xlsx" },
  slides: { path: "export/pdf", ext: ".pdf", label: "pdf" },
};

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) {
    out.push(list.slice(i, i + size));
  }
  return out;
}

function emptyState() {
  return { version: 1, folders: {}, threads: {} };
}

/**
 * Exports everything the user can see in Quip.
 *
 * - All work is sequential and awaited: the export is only finished when
 *   every file is written.
 * - Each failure is recorded instead of silently skipped, and listed in a
 *   report at the end.
 * - With a writer that supports it, progress is stored next to the files so
 *   an interrupted export continues where it stopped, and documents that did
 *   not change since the last run are skipped.
 */
export class Exporter {
  constructor({
    client,
    writer,
    includeComments = true,
    log = () => {},
    checkpoint = async () => {},
    onProgress = () => {},
  }) {
    this.client = client;
    this.writer = writer;
    this.includeComments = includeComments;
    this.log = log;
    this.checkpoint = checkpoint;
    this.onProgress = onProgress;

    this.md = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
    this.md.use(gfm); // tables, task lists, strikethrough
    this.names = new NameRegistry();
    this.state = emptyState();
    this.visitedFolders = new Set();
    this.seenThreads = new Set();
    this.useV1Threads = false;
    this.failures = [];
    this.stats = { exported: 0, unchanged: 0, duplicates: 0, failed: 0, files: 0 };
  }

  // ---------- state (resume) ----------

  async _loadState() {
    if (!this.writer.supportsResume) {
      return;
    }
    const text = await this.writer.readText(STATE_PATH);
    if (!text) {
      return;
    }
    try {
      const state = JSON.parse(text);
      if (state && state.version === 1) {
        this.state = { ...emptyState(), ...state };
      }
    } catch {
      this.log("Could not read the progress file of an earlier export, starting from scratch.");
      return;
    }
    // names from the earlier run stay the same
    for (const dir of Object.values(this.state.folders)) {
      const parts = dir.split("/");
      const name = parts.pop();
      this.names.reserve(parts.join("/"), name);
    }
    for (const t of Object.values(this.state.threads)) {
      this.names.reserve(t.dir, t.base, DOC_SUFFIXES);
    }
    const done = Object.values(this.state.threads).filter((t) => t.done).length;
    this.log(`Found an earlier export in this folder with ${done} documents. Continuing it.`);
  }

  async _saveState() {
    if (this.writer.supportsResume) {
      await this.writer.write(STATE_PATH, JSON.stringify(this.state));
    }
  }

  async _write(path, data) {
    await this.writer.write(path, data);
    this.stats.files++;
  }

  _fail(what, err, link) {
    const message = err instanceof Error ? err.message : String(err);
    this.failures.push({ what, message, link });
    this.log(`ERROR ${what}: ${message}`);
    if (err instanceof QuipApiError && err.status === 401) {
      throw new QuipApiError("Your access token seems to be invalid or expired.", 401, err.path);
    }
  }

  // ---------- Quip API ----------

  async _getFolders(ids) {
    const result = new Map();
    for (const part of chunk(ids, FOLDER_BATCH)) {
      try {
        const res = await this.client.request(`1/folders/?ids=${part.join(",")}`);
        for (const id of part) {
          if (res[id] && res[id].folder) {
            result.set(id, res[id]);
          }
        }
      } catch (err) {
        if (err instanceof QuipApiError && err.status === 401) {
          throw err;
        }
        // bulk request not possible: fall back to one request per folder
        for (const id of part) {
          try {
            result.set(id, await this.client.request(`1/folders/${id}`));
          } catch (e) {
            this._fail(`folder ${id}`, e);
          }
        }
      }
      for (const id of part) {
        if (!result.has(id) && !this.failures.some((f) => f.what === `folder ${id}`)) {
          this._fail(`folder ${id}`, new Error("Quip returned no data for this folder"));
        }
      }
    }
    return result;
  }

  /** Metadata (title, type, updated_usec) of many threads with few requests. */
  async _getThreadMeta(ids) {
    const result = new Map();
    if (this.useV1Threads) {
      return result;
    }
    for (const part of chunk(ids, THREAD_BATCH)) {
      try {
        const res = await this.client.request(`2/threads/?ids=${part.join(",")}`);
        for (const id of part) {
          if (res[id] && res[id].id) {
            result.set(id, res[id]);
          }
        }
      } catch (err) {
        if (err instanceof QuipApiError && err.status === 401) {
          throw err;
        }
        // e.g. an older CORS proxy that only allows /1/ -> use the v1 API
        this.log(`Quip API v2 not available (${err.message}), using API v1 for documents.`);
        this.useV1Threads = true;
        return new Map();
      }
    }
    return result;
  }

  /** Returns {meta, html}. */
  async _getThreadContent(id, meta) {
    if (!this.useV1Threads && meta) {
      try {
        let html = "";
        let cursor = "";
        do {
          const res = await this.client.request(
            `2/threads/${id}/html${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`
          );
          html += res.html || "";
          cursor = res.response_metadata && res.response_metadata.next_cursor;
        } while (cursor);
        return { meta, html };
      } catch (err) {
        if (!(err instanceof QuipApiError) || ![400, 403, 404].includes(err.status)) {
          throw err;
        }
        // try the older endpoint for this document before giving up
        this.log(`Quip API v2 could not deliver this document (${err.message}), trying API v1.`);
      }
    }
    const res = await this.client.request(`1/threads/${id}`);
    return { meta: res.thread, html: res.html || "" };
  }

  async _getAllMessages(id) {
    const all = [];
    let before = null;
    for (;;) {
      const page = await this.client.request(
        `1/messages/${id}?count=${MESSAGE_PAGE}${before ? `&max_created_usec=${before}` : ""}`
      );
      if (!Array.isArray(page) || page.length === 0) {
        break;
      }
      all.push(...page);
      if (page.length < MESSAGE_PAGE) {
        break;
      }
      before = Math.min(...page.map((m) => m.created_usec)) - 1;
    }
    return all;
  }

  // ---------- export ----------

  async run() {
    await this._loadState();

    const user = await this.client.request("1/users/current");
    this.log(`Exporting the Quip account of ${user.name}`);

    const sharedIds = Array.isArray(user.shared_folder_ids) ? user.shared_folder_ids : [];
    const groupIds = Array.isArray(user.group_folder_ids) ? user.group_folder_ids : [];

    const privateFolders = await this._getFolders([user.private_folder_id].filter(Boolean));
    for (const [id, folder] of privateFolders) {
      await this._exportFolder(id, folder, "");
    }
    await this._exportFolderList("Shared", sharedIds);
    await this._exportFolderList("Group", groupIds);

    await this._writeReport();
    await this._saveState();
    this.log(
      `Finished: ${this.stats.exported} documents exported, ${this.stats.unchanged} unchanged, ` +
        `${this.failures.length} errors, ${this.client.totalCalls} API calls.`
    );
    return { stats: this.stats, failures: this.failures };
  }

  async _exportFolderList(title, ids) {
    if (ids.length === 0) {
      return;
    }
    const dir = this._folderDir(`virtual:${title}`, "", title);
    const folders = await this._getFolders(ids);
    for (const id of ids) {
      if (folders.has(id)) {
        await this._exportFolder(id, folders.get(id), dir);
      }
    }
  }

  _folderDir(id, parentDir, title) {
    if (this.state.folders[id]) {
      return this.state.folders[id];
    }
    const name = this.names.claim(parentDir, sanitizeName(title));
    const dir = joinPath(parentDir, name);
    this.state.folders[id] = dir;
    return dir;
  }

  async _exportFolder(id, folder, parentDir) {
    if (this.visitedFolders.has(id)) {
      // the same folder can be linked from several places
      return;
    }
    this.visitedFolders.add(id);

    const dir = this._folderDir(id, parentDir, folder.folder.title);
    this.log(`Exporting folder ${dir}`);

    const children = Array.isArray(folder.children) ? folder.children : [];
    const threadIds = children.map((c) => c.thread_id).filter(Boolean);
    const folderIds = children
      .map((c) => c.folder_id)
      .filter((fid) => fid && !this.visitedFolders.has(fid));

    const meta = await this._getThreadMeta(threadIds.filter((t) => !this.seenThreads.has(t)));
    for (const threadId of threadIds) {
      await this._exportThread(threadId, meta.get(threadId), dir);
    }

    if (folderIds.length > 0) {
      const subfolders = await this._getFolders(folderIds);
      for (const fid of folderIds) {
        if (subfolders.has(fid)) {
          await this._exportFolder(fid, subfolders.get(fid), dir);
        }
      }
    }
  }

  async _exportThread(id, meta, dir) {
    if (this.seenThreads.has(id)) {
      this.stats.duplicates++;
      return; // already exported in another folder during this run
    }
    this.seenThreads.add(id);

    const prev = this.state.threads[id];
    if (prev && prev.done && meta && prev.updated_usec === meta.updated_usec) {
      this.stats.unchanged++;
      return;
    }

    await this.checkpoint();

    const link = `https://quip.com/${(meta && meta.secret_path) || id}`;
    let content;
    try {
      content = await this._getThreadContent(id, meta);
    } catch (err) {
      this.stats.failed++;
      this._fail(`document "${(meta && meta.title) || id}" in ${dir || "/"}`, err, link);
      return;
    }

    const thread = content.meta || {};
    if (!meta && prev && prev.done && thread.updated_usec && prev.updated_usec === thread.updated_usec) {
      // API v1: metadata only arrives together with the content
      this.stats.unchanged++;
      return;
    }
    const title = thread.title || "Untitled";
    const type = String(thread.type || "document").toLowerCase();
    const base =
      prev && prev.dir === dir
        ? prev.base
        : this.names.claim(dir, sanitizeName(title), DOC_SUFFIXES);
    const filePath = joinPath(dir, base);
    const label = `"${title}" (${filePath})`;
    const errorsBefore = this.failures.length;

    this.log(`Exporting ${type} ${filePath}`);

    // images and attached files
    let html = content.html;
    try {
      html = await rewriteBlobs(html, async (ref) => {
        try {
          const blob = await this.client.request(`1/${ref.path}`, { as: "binary" });
          const ext = extensionForContentType(blob.contentType, ref.kind === "image" ? "png" : "bin");
          const name = `${ref.kind === "image" ? "image" : "file"}_${ref.index}.${ext}`;
          await this._write(joinPath(filePath + "_files", name), blob.data);
          return `${base}_files/${name}`;
        } catch (err) {
          this._fail(`${ref.kind} ${ref.index} of ${label}`, err, link);
          return null;
        }
      });
    } catch (err) {
      if (err instanceof QuipApiError && err.status === 401) {
        throw err;
      }
      this._fail(`images of ${label}`, err, link);
    }

    const page =
      `<!doctype html><html><head><meta charset="UTF-8"><title>${escapeHtml(title)}</title></head>` +
      `<body>${html}</body></html>`;
    await this._write(`${filePath}.html`, page);
    try {
      await this._write(`${filePath}.md`, this.md.turndown(html));
    } catch (err) {
      this._fail(`Markdown of ${label}`, err, link);
    }

    const binary = BINARY_EXPORTS[type];
    if (binary) {
      try {
        const res = await this.client.request(`1/threads/${id}/${binary.path}`, { as: "binary" });
        await this._write(filePath + binary.ext, res.data);
      } catch (err) {
        this._fail(`${binary.label} of ${label}`, err, link);
      }
    }

    if (this.includeComments) {
      try {
        const messages = await this._getAllMessages(id);
        if (messages.some((m) => m.visible !== false)) {
          await this._write(`${filePath}.comments.md`, messagesToMarkdown(title, messages));
        }
      } catch (err) {
        this._fail(`comments of ${label}`, err, link);
      }
    }

    const ok = this.failures.length === errorsBefore;
    this.state.threads[id] = {
      dir,
      base,
      updated_usec: thread.updated_usec || (meta && meta.updated_usec) || null,
      done: ok,
    };
    if (ok) {
      this.stats.exported++;
    } else {
      this.stats.failed++;
    }
    await this._saveState();
    this.onProgress(this.stats);
  }

  async _writeReport() {
    const lines = [
      "# Quip export report",
      "",
      `Date: ${new Date().toLocaleString()}`,
      "",
      `- Documents exported: ${this.stats.exported}`,
      `- Unchanged since the last export (skipped): ${this.stats.unchanged}`,
      `- Documents with errors: ${this.stats.failed}`,
      `- API calls: ${this.client.totalCalls}`,
      "",
    ];
    if (this.failures.length === 0) {
      lines.push("No errors.");
    } else {
      lines.push(
        "## Errors",
        "",
        "These items could not be exported completely. Start the export again with the same folder to retry them.",
        ""
      );
      for (const f of this.failures) {
        lines.push(`- **${f.what}**: ${f.message}${f.link ? ` ([open in Quip](${f.link}))` : ""}`);
      }
    }
    await this.writer.write(REPORT_PATH, lines.join("\n") + "\n");
  }
}
