// A small in-memory imitation of the Quip API, used by the tests.

export const API = "https://api.test/";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

export function defaultAccount() {
  return {
    user: {
      name: "Test User",
      private_folder_id: "FPRIVATE001",
      shared_folder_ids: ["FSHARED0001"],
      group_folder_ids: ["FGROUP00001"],
    },
    folders: {
      FPRIVATE001: {
        title: "Private",
        children: ["TDOC0000001", "TDOC0000002", "TSHEET00001", "TSLIDES0001", "TCJK0000001", "FSUB0000001"],
      },
      FSUB0000001: { title: "Sub: folder?", children: ["TDOC0000003"] },
      FSHARED0001: { title: "Team", children: ["TDOC0000001", "FSUB0000001"] }, // linked twice
      FGROUP00001: { title: "Group stuff", children: [] }, // empty folder
    },
    threads: {
      TDOC0000001: {
        title: "Notes",
        type: "DOCUMENT",
        updated_usec: 1000,
        html:
          '<h1>Hello</h1><p>Text</p><img src="/blob/TDOC0000001/blobA"><img src=\'/blob/TDOC0000001/blobA\'>' +
          "<img src='/blob/TDOC0000001/blobB'><a href='/blob/TDOC0000001/fileC'>report.pdf</a>",
        messages: [
          { id: "m1", author_name: "Alice", text: "First!", created_usec: 1_600_000_000_000_000 },
          { id: "m2", author_name: "Bob", text: "Second", created_usec: 1_600_000_100_000_000 },
        ],
      },
      TDOC0000002: { title: "Notes", type: "DOCUMENT", updated_usec: 1000, html: "<p>other notes</p>" },
      TDOC0000003: { title: "Deep doc", type: "DOCUMENT", updated_usec: 1000, html: "<p>deep</p>" },
      TSHEET00001: { title: "Budget", type: "SPREADSHEET", updated_usec: 1000, html: "<table><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></table>" },
      TSLIDES0001: { title: "Deck", type: "SLIDES", updated_usec: 1000, html: "<p>slides</p>" },
      TCJK0000001: { title: "会议记录 <draft>", type: "DOCUMENT", updated_usec: 1000, html: "<p>中文</p>" },
    },
    blobs: {
      "TDOC0000001/blobA": { data: PNG, type: "image/png" },
      "TDOC0000001/blobB": { data: JPG, type: "image/jpeg" },
      "TDOC0000001/fileC": { data: new Uint8Array([1, 2, 3]), type: "application/pdf" },
    },
  };
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/**
 * @param {object} account see defaultAccount()
 * @param {object} [options]
 * @param {boolean} [options.v2Disabled] answer every /2/ request with 403 (old CORS proxy)
 * @param {Object<string, Array<number|{status:number, headers:object}>>} [options.failures]
 *        path prefix -> statuses to answer with before succeeding
 * @param {string} [options.token] expected token
 */
export function createFakeQuip(account = defaultAccount(), options = {}) {
  const calls = [];
  const failures = Object.fromEntries(
    Object.entries(options.failures || {}).map(([k, v]) => [k, [...v]])
  );
  const token = options.token || "TOKEN";

  const threadMeta = (id) => {
    const t = account.threads[id];
    return { id, title: t.title, type: t.type, updated_usec: t.updated_usec, secret_path: `s${id}` };
  };
  const folderObj = (id) => {
    const f = account.folders[id];
    return {
      folder: { id, title: f.title },
      children: f.children.map((c) => (c.startsWith("F") ? { folder_id: c } : { thread_id: c })),
    };
  };

  async function fetchImpl(url, init = {}) {
    const path = url.slice(API.length);
    calls.push(path);
    if ((init.headers || {}).Authorization !== `Bearer ${token}`) {
      return json({ error: "Invalid token" }, 401);
    }
    for (const prefix of Object.keys(failures)) {
      if (path.startsWith(prefix) && failures[prefix].length > 0) {
        const f = failures[prefix].shift();
        const { status, headers } = typeof f === "number" ? { status: f, headers: {} } : f;
        return json({ error: `fail ${status}` }, status, headers);
      }
    }
    if (options.v2Disabled && path.startsWith("2/")) {
      return new Response("apiurl not allowed", { status: 403 });
    }

    const [pathname, query = ""] = path.split("?");
    const params = new URLSearchParams(query);
    let m;

    if (pathname === "1/users/current") {
      return json(account.user);
    }
    if (pathname === "1/folders/") {
      const out = {};
      for (const id of params.get("ids").split(",")) {
        out[id] = account.folders[id] ? folderObj(id) : { error: "not found" };
      }
      return json(out);
    }
    if ((m = /^1\/folders\/(\w+)$/.exec(pathname))) {
      return account.folders[m[1]] ? json(folderObj(m[1])) : json({ error: "not found" }, 404);
    }
    if (pathname === "2/threads/") {
      const ids = params.get("ids").split(",");
      if (ids.length > 100) {
        return json({ error: "too many" }, 413);
      }
      const out = {};
      for (const id of ids) {
        out[id] = account.threads[id] ? threadMeta(id) : { error: `Not found: '${id}'` };
      }
      return json(out);
    }
    if ((m = /^2\/threads\/(\w+)\/html$/.exec(pathname))) {
      const t = account.threads[m[1]];
      if (!t) {
        return json({ error: "not found" }, 404);
      }
      // two pages, to exercise the cursor handling
      const half = Math.ceil(t.html.length / 2);
      return params.get("cursor") === "page2"
        ? json({ html: t.html.slice(half), response_metadata: { next_cursor: "" } })
        : json({ html: t.html.slice(0, half), response_metadata: { next_cursor: "page2" } });
    }
    if ((m = /^1\/threads\/(\w+)$/.exec(pathname))) {
      const t = account.threads[m[1]];
      return t ? json({ thread: threadMeta(m[1]), html: t.html }) : json({ error: "not found" }, 404);
    }
    if ((m = /^1\/threads\/(\w+)\/export\/(docx|xlsx|pdf)$/.exec(pathname))) {
      const t = account.threads[m[1]];
      const allowed = { docx: "DOCUMENT", xlsx: "SPREADSHEET", pdf: "SLIDES" }[m[2]];
      if (!t || t.type !== allowed) {
        return json({ error: "Bad Request" }, 400);
      }
      return new Response(new TextEncoder().encode(`${m[2]}:${t.title}`), {
        headers: { "Content-Type": "application/octet-stream" },
      });
    }
    if ((m = /^1\/messages\/(\w+)$/.exec(pathname))) {
      const t = account.threads[m[1]];
      const count = Number(params.get("count") || 25);
      const max = params.has("max_created_usec") ? Number(params.get("max_created_usec")) : Infinity;
      const msgs = ((t && t.messages) || [])
        .filter((x) => x.created_usec <= max)
        .sort((a, b) => b.created_usec - a.created_usec)
        .slice(0, count);
      return json(msgs);
    }
    if ((m = /^1\/blob\/(\w+)\/(\w+)$/.exec(pathname))) {
      const b = account.blobs[`${m[1]}/${m[2]}`];
      return b
        ? new Response(b.data, { headers: { "Content-Type": b.type } })
        : json({ error: "not found" }, 404);
    }
    return json({ error: `unknown path ${path}` }, 404);
  }

  return { fetchImpl, calls, account };
}
