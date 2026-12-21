// Does a name in the certificate (the pattern) cover the site the user asked for (the host)?
// A pattern may start with "*." and that star stands for exactly one label. Capital letters do not matter.
function hostMatches(pattern: string, host: string): boolean {
  const p = pattern.toLowerCase().split("."), h = host.toLowerCase().split(".")
  if (p.length !== h.length || p.includes("") || h.includes("")) return false
  return p.every((label, i) => (i === 0 && label === "*") || label === h[i])
}
