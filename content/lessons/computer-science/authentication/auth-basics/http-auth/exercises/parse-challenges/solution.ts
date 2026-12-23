// Read a WWW-Authenticate value into a list of [scheme, params] pairs, one for each challenge. Parameter names are lower case. splitList and unquote are given above.
function parseChallenges(header: string): [string, Record<string, string>][] {
  const out: [string, Record<string, string>][] = []
  for (const piece of splitList(header)) {
    const i = piece.indexOf("=")
    const name = i < 0 ? "" : piece.slice(0, i).trim()
    if (i >= 0 && !name.includes(" ")) {
      out[out.length - 1][1][name.toLowerCase()] = unquote(piece.slice(i + 1).trim())
    } else {
      const sp = piece.indexOf(" ")
      out.push([sp < 0 ? piece : piece.slice(0, sp), {}])
      if (sp >= 0) {
        const first = piece.slice(sp + 1), j = first.indexOf("=")
        out[out.length - 1][1][first.slice(0, j).trim().toLowerCase()] = unquote(first.slice(j + 1).trim())
      }
    }
  }
  return out
}
