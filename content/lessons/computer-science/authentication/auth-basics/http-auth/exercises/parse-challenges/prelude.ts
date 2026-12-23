// Given to you: splitList(header) cuts a header at the commas that are outside quotes and trims each piece. unquote(value) removes quotes and escapes.
function splitList(header: string): string[] {
  const out: string[] = []
  let cur = "", inQ = false
  for (let i = 0; i < header.length; i++) {
    const c = header[i]
    if (inQ) {
      cur += c
      if (c === "\\" && i + 1 < header.length) cur += header[++i]
      else if (c === '"') inQ = false
    } else if (c === '"') { inQ = true; cur += c }
    else if (c === ",") { out.push(cur); cur = "" }
    else cur += c
  }
  out.push(cur)
  return out.map((p) => p.trim()).filter((p) => p !== "")
}

function unquote(value: string): string {
  if (value.length < 2 || value[0] !== '"' || value[value.length - 1] !== '"') return value
  let out = ""
  for (let i = 1; i < value.length - 1; i++) {
    if (value[i] === "\\") i++
    out += value[i]
  }
  return out
}
