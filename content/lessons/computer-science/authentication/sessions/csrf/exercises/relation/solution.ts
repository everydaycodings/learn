// How does the page at "from" relate to the server at "to"? "same-origin", "same-site" (same scheme and registrable domain) or "cross-site".
function relation(from: string, to: string): string {
  const a = parts(from), b = parts(to)
  if (a.join("|") === b.join("|")) return "same-origin"
  return a[0] === b[0] && registrable(a[1]) === registrable(b[1]) ? "same-site" : "cross-site"
}
