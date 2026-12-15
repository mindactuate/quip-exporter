import { describe, it, expect } from "vitest";
import { Exporter, STATE_PATH, REPORT_PATH } from "./exporter";
import { QuipClient, QuipApiError } from "./quipClient";
import { RateLimiter } from "./rateLimiter";
import { MemoryWriter } from "./writers";
import { API, createFakeQuip, defaultAccount } from "./testing/fakeQuip";

function setup({ account, fakeOptions, writer, includeComments = true, token = "TOKEN", onProgress } = {}) {
  const fake = createFakeQuip(account, fakeOptions);
  const clock = { t: Date.UTC(2026, 0, 1) };
  const now = () => clock.t;
  const sleep = async (ms) => {
    clock.t += ms;
  };
  const logs = [];
  const client = new QuipClient({
    token,
    limiter: new RateLimiter({ now, sleep }),
    buildUrl: (path) => API + path,
    fetchImpl: fake.fetchImpl,
    sleep,
    now,
    log: (m) => logs.push(m),
  });
  writer = writer || new MemoryWriter();
  const exporter = new Exporter({ client, writer, includeComments, log: (m) => logs.push(m), onProgress });
  return { fake, client, writer, exporter, logs, clock };
}

const text = (data) => (typeof data === "string" ? data : new TextDecoder().decode(data));

describe("Exporter", () => {
  it("exports every document with all its files", async () => {
    const { exporter, writer } = setup();
    const { stats, failures } = await exporter.run();

    expect(failures).toEqual([]);
    expect(stats.exported).toBe(6);
    const files = [...writer.files.keys()].sort();
    expect(files).toEqual(
      [
        ".quip-exporter/state.json",
        "_export-report.md",
        "Private/Budget.html",
        "Private/Budget.md",
        "Private/Budget.xlsx",
        "Private/Deck.html",
        "Private/Deck.md",
        "Private/Deck.pdf",
        "Private/Notes (2).docx",
        "Private/Notes (2).html",
        "Private/Notes (2).md",
        "Private/Notes.comments.md",
        "Private/Notes.docx",
        "Private/Notes.html",
        "Private/Notes.md",
        "Private/Notes_files/file_3.pdf",
        "Private/Notes_files/image_1.png",
        "Private/Notes_files/image_2.jpg",
        "Private/Sub_ folder_/Deep doc.docx",
        "Private/Sub_ folder_/Deep doc.html",
        "Private/Sub_ folder_/Deep doc.md",
        "Private/会议记录 _draft_.docx",
        "Private/会议记录 _draft_.html",
        "Private/会议记录 _draft_.md",
        // nothing under Shared/: the shared folder only links to a document
        // and a folder that were already exported from Private
      ].sort()
    );
  });

  it("rewrites image and attachment links and keeps the html complete across pages", async () => {
    const { exporter, writer } = setup();
    await exporter.run();
    const html = writer.files.get("Private/Notes.html");
    expect(html).toContain("<title>Notes</title>");
    expect(html).toContain('<img src="Notes_files/image_1.png"><img src="Notes_files/image_1.png">');
    expect(html).toContain('<img src="Notes_files/image_2.jpg">');
    expect(html).toContain('<a href="Notes_files/file_3.pdf">report.pdf</a>');
    expect(writer.files.get("Private/Notes.md")).toContain("# Hello");
    expect(writer.files.get("Private/Budget.md")).toContain("| 1   |");
    expect(writer.files.get("Private/会议记录 _draft_.html")).toContain("<title>会议记录 &lt;draft&gt;</title>");
    expect(text(writer.files.get("Private/Notes_files/image_2.jpg"))).toBe(
      text(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))
    );
  });

  it("exports comments oldest first", async () => {
    const { exporter, writer } = setup();
    await exporter.run();
    const md = writer.files.get("Private/Notes.comments.md");
    expect(md.indexOf("Alice")).toBeLessThan(md.indexOf("Bob"));
    expect(md).toContain("> First!");
  });

  it("pages through more than 100 comments", async () => {
    const account = defaultAccount();
    account.threads.TDOC0000002.messages = Array.from({ length: 230 }, (_, i) => ({
      id: `m${i}`,
      author_name: "A",
      text: `msg ${i}`,
      created_usec: 1_600_000_000_000_000 + i * 1000,
    }));
    const { exporter, writer } = setup({ account });
    await exporter.run();
    const md = writer.files.get("Private/Notes (2).comments.md");
    expect(md.match(/^> msg /gm)).toHaveLength(230);
  });

  it("can skip comments", async () => {
    const { exporter, writer, fake } = setup({ includeComments: false });
    await exporter.run();
    expect(writer.files.has("Private/Notes.comments.md")).toBe(false);
    expect(fake.calls.some((c) => c.startsWith("1/messages/"))).toBe(false);
  });

  it("fetches each folder and document only once", async () => {
    const { exporter, fake } = setup();
    await exporter.run();
    const htmlCalls = fake.calls.filter((c) => /^2\/threads\/\w+\/html/.test(c));
    // 6 documents with 2 html pages each
    expect(htmlCalls).toHaveLength(12);
    expect(fake.calls.filter((c) => c.includes("FSUB0000001"))).toHaveLength(1);
  });

  it("retries rate limited and failing requests and waits as told", async () => {
    const { exporter, writer, clock, logs } = setup({
      fakeOptions: {
        failures: {
          "1/threads/TDOC0000002/export/docx": [
            { status: 503, headers: { "Retry-After": "120" } },
            429,
            500,
          ],
        },
      },
    });
    const start = clock.t;
    const { failures } = await exporter.run();
    expect(failures).toEqual([]);
    expect(text(writer.files.get("Private/Notes (2).docx"))).toBe("docx:Notes");
    expect(clock.t - start).toBeGreaterThanOrEqual(121_000);
    expect(logs.some((l) => l.includes("rate limit"))).toBe(true);
  });

  it("records failures, writes a report and retries them in the next run", async () => {
    const account = defaultAccount();
    delete account.blobs["TDOC0000001/blobB"]; // image is gone -> 404
    const first = setup({ account, fakeOptions: { failures: { "2/threads/TDOC0000003/html": [404], "1/threads/TDOC0000003": [404] } } });
    const result = await first.exporter.run();

    expect(result.failures.map((f) => f.what)).toEqual([
      'image 2 of "Notes" (Private/Notes)',
      'document "Deep doc" in Private/Sub_ folder_',
    ]);
    expect(result.failures[0].link).toBe("https://quip.com/sTDOC0000001");
    const report = first.writer.files.get(REPORT_PATH);
    expect(report).toContain("## Errors");
    expect(report).toContain("Deep doc");
    // the rest is complete
    expect(first.writer.files.has("Private/Notes.docx")).toBe(true);

    // second run into the same folder: only the failed documents are fetched again
    account.blobs["TDOC0000001/blobB"] = { data: new Uint8Array([1]), type: "image/jpeg" };
    const second = setup({ account, writer: first.writer });
    const r2 = await second.exporter.run();
    expect(r2.failures).toEqual([]);
    expect(r2.stats).toMatchObject({ exported: 2, unchanged: 4 });
    const htmlCalls = second.fake.calls.filter((c) => /\/html/.test(c));
    expect(htmlCalls.map((c) => c.split("/")[2])).toEqual(
      expect.arrayContaining(["TDOC0000001", "TDOC0000003"])
    );
    expect(new Set(htmlCalls.map((c) => c.split("/")[2])).size).toBe(2);
    expect(first.writer.files.has("Private/Sub_ folder_/Deep doc.html")).toBe(true);
    expect(first.writer.files.get(REPORT_PATH)).toContain("No errors.");
  });

  it("re-exports changed documents under the same name", async () => {
    const account = defaultAccount();
    const first = setup({ account });
    await first.exporter.run();

    account.threads.TDOC0000002.updated_usec = 2000;
    account.threads.TDOC0000002.html = "<p>new text</p>";
    const second = setup({ account, writer: first.writer });
    const r2 = await second.exporter.run();
    expect(r2.stats).toMatchObject({ exported: 1, unchanged: 5 });
    expect(first.writer.files.get("Private/Notes (2).html")).toContain("new text");
    expect([...first.writer.files.keys()].some((k) => k.includes("Notes (3)"))).toBe(false);
    const state = JSON.parse(first.writer.files.get(STATE_PATH));
    expect(state.threads.TDOC0000002.updated_usec).toBe(2000);
  });

  it("falls back to API v1 when the proxy only allows /1/", async () => {
    const { exporter, writer, fake } = setup({ fakeOptions: { v2Disabled: true } });
    const { failures, stats } = await exporter.run();
    expect(failures).toEqual([]);
    expect(stats.exported).toBe(6);
    expect(writer.files.get("Private/Notes.html")).toContain("Notes_files/image_1.png");
    expect(fake.calls.filter((c) => c.startsWith("2/"))).toHaveLength(1); // tried once
  });

  it("stops with a clear message when the token is invalid", async () => {
    const { exporter } = setup({ token: "WRONG" });
    await expect(exporter.run()).rejects.toThrow(QuipApiError);
  });

  it("stops when the token expires in the middle of the export", async () => {
    const { exporter } = setup({
      fakeOptions: { failures: { "1/threads/TDOC0000001/export/docx": [401] } },
    });
    await expect(exporter.run()).rejects.toThrow(/access token/);
  });

  it("reports progress: first the scan, then documents done out of the total", async () => {
    const events = [];
    const { exporter } = setup({ onProgress: (p) => events.push(p) });
    await exporter.run();

    const phases = events.map((e) => e.phase);
    expect(phases[0]).toBe("scan");
    expect(phases.indexOf("export")).toBeGreaterThan(phases.lastIndexOf("scan"));
    expect(phases[phases.length - 1]).toBe("done");

    const exportEvents = events.filter((e) => e.phase === "export");
    expect(exportEvents.every((e) => e.total === 6)).toBe(true);
    expect(exportEvents[0].done).toBe(0);
    expect(exportEvents[0].remainingMs).toBeGreaterThan(0);
    // done never goes backwards
    exportEvents.reduce((prev, e) => {
      expect(e.done).toBeGreaterThanOrEqual(prev);
      return e.done;
    }, 0);
    expect(exportEvents.some((e) => e.current === "Budget")).toBe(true);

    const last = events[events.length - 1];
    expect(last).toMatchObject({ total: 6, done: 6, exported: 6, scannedFolders: 4, scannedDocuments: 6 });
    expect(last.remainingMs).toBe(null);
  });

  it("counts unchanged documents as done when continuing an export", async () => {
    const first = setup();
    await first.exporter.run();
    const events = [];
    const second = setup({ writer: first.writer, onProgress: (p) => events.push(p) });
    await second.exporter.run();
    expect(events[events.length - 1]).toMatchObject({ total: 6, done: 6, unchanged: 6, exported: 0 });
  });

  it("does not keep state for zip exports", async () => {
    const writer = new MemoryWriter({ supportsResume: false });
    const { exporter } = setup({ writer });
    await exporter.run();
    expect(writer.files.has(STATE_PATH)).toBe(false);
    expect(writer.files.has(REPORT_PATH)).toBe(true);
  });
});
