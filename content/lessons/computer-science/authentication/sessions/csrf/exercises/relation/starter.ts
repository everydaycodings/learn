// How does the page at "from" relate to the server at "to"? "same-origin", "same-site" (same scheme and registrable domain) or "cross-site".
function relation(from: string, to: string): string {
  const a = parts(from), b = parts(to)
  if (a.join("|") === b.join("|")) return "same-origin"
  return "cross-site" // not finished: when is it the same site?
}
