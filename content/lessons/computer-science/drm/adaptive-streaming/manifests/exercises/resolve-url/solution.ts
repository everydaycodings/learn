// Return the full address of ref, a link found inside the playlist at base. Handle complete links, links from the root (/x) and relative links with ./ and ../.
function resolveUrl(base: string, ref: string): string {
  if (ref.includes("://")) return ref
  const root = base.indexOf("/", base.indexOf("://") + 3)
  const folder = base.slice(root, base.lastIndexOf("/") + 1)
  const out: string[] = []
  for (const part of (ref.startsWith("/") ? ref : folder + ref).split("/")) {
    if (part === "..") { if (out.length > 1) out.pop() }
    else if (part !== ".") out.push(part)
  }
  return base.slice(0, root) + out.join("/")
}
