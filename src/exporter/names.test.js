import { describe, it, expect } from "vitest";
import { sanitizeName, NameRegistry } from "./names";

describe("sanitizeName", () => {
  it("keeps spaces and non-latin letters", () => {
    expect(sanitizeName("Meeting Notes 2024")).toBe("Meeting Notes 2024");
    expect(sanitizeName("会议记录")).toBe("会议记录");
    expect(sanitizeName("Привет мир 🎉")).toBe("Привет мир 🎉");
    expect(sanitizeName("Übersicht Größe")).toBe("Übersicht Größe");
  });

  it("replaces characters that are not allowed in file names", () => {
    expect(sanitizeName('a/b\\c:d*e?f"g<h>i|j')).toBe("a_b_c_d_e_f_g_h_i_j");
    expect(sanitizeName("../../etc/passwd")).toBe("_.._etc_passwd");
  });

  it("handles empty, dotted and reserved names", () => {
    expect(sanitizeName("")).toBe("Untitled");
    expect(sanitizeName(null)).toBe("Untitled");
    expect(sanitizeName("   ")).toBe("Untitled");
    expect(sanitizeName("???")).toBe("Untitled");
    expect(sanitizeName("..")).toBe("Untitled");
    expect(sanitizeName("CON")).toBe("CON_");
    expect(sanitizeName("nul.txt")).toBe("nul.txt_");
  });

  it("shortens long names without breaking emoji", () => {
    const name = sanitizeName("🎉".repeat(100));
    expect(Array.from(name)).toHaveLength(80);
    expect(name).toBe("🎉".repeat(80));
  });
});

describe("NameRegistry", () => {
  it("numbers duplicates per directory, case-insensitively", () => {
    const r = new NameRegistry();
    expect(r.claim("a", "Notes")).toBe("Notes");
    expect(r.claim("a", "notes")).toBe("notes (2)");
    expect(r.claim("a", "Notes")).toBe("Notes (3)");
    expect(r.claim("b", "Notes")).toBe("Notes");
  });

  it("checks every suffix of a document", () => {
    const r = new NameRegistry();
    r.claim("", "Report.html");
    expect(r.claim("", "Report", [".html", ".md"])).toBe("Report (2)");
  });

  it("respects reserved names from an earlier run", () => {
    const r = new NameRegistry();
    r.reserve("x", "Doc", [".html"]);
    expect(r.claim("x", "Doc", [".html"])).toBe("Doc (2)");
  });
});
