/** Cuts a script into statements, as psql does. A script sent in one piece would run as one transaction, and VACUUM would fail. */
export function split(sql: string): string[] {
  const out: string[] = [];
  let start = 0;
  const token = /--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:[^']|'')*(?:'|$)|"[^"]*(?:"|$)|(\$\w*\$)[\s\S]*?(?:\1|$)|;/g;
  for (const m of sql.matchAll(token)) if (m[0] === ";") { out.push(sql.slice(start, m.index)); start = m.index + 1; }
  out.push(sql.slice(start));
  return out.map((s) => s.trim()).filter((s) => s.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, "").trim() !== "");
}
