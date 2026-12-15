// Formats a thread's messages (comments / chat) as Markdown.

function formatDate(usec) {
  if (!usec) {
    return "";
  }
  return new Date(Math.floor(usec / 1000)).toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}

export function messagesToMarkdown(title, messages) {
  const sorted = [...messages].sort((a, b) => (a.created_usec || 0) - (b.created_usec || 0));
  const lines = [`# Comments: ${title}`, ""];
  for (const msg of sorted) {
    if (msg.visible === false) {
      continue;
    }
    const author = msg.author_name || msg.author_id || "Unknown";
    lines.push(`**${author}** · ${formatDate(msg.created_usec)}`, "");
    if (msg.text) {
      lines.push(...String(msg.text).split("\n").map((l) => `> ${l}`));
    }
    for (const file of msg.files || []) {
      lines.push(`> 📎 ${file.name || file.hash || "attachment"}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}
