// Read the key IDs from "keyids" initialization data (or a request): JSON with a "kids" list of base64url text. Return them in hex, or [] if anything is wrong.
function readKids(text: string): string[] {
  let data: any
  try {
    data = JSON.parse(text)
  } catch {
    return []
  }
  if (!data || !Array.isArray(data.kids)) return []
  const out: string[] = []
  for (const kid of data.kids) {
    const bytes = typeof kid === "string" ? b64urlDecode(kid) : null
    if (!bytes || bytes.length !== 16) return []
    out.push(toHex(bytes))
  }
  return out
}
