// Check a chain the way a browser does. chain[0] is the leaf, then the intermediates the server sent. store holds the roots you trust.
// Return "ok", or the first problem: "name", "dates", "signature", "ca" or "trust".
// Given: validOn, hostMatches, signedBy and mayIssue from the earlier exercises.
function checkChain(chain: Cert[], host: string, today: string, store: Cert[]): string {
  if (!chain[0].names.some((n) => hostMatches(n, host))) return "name"
  const anchor = store.find((r) => r.subject === chain[chain.length - 1].issuer)
  const path = anchor ? [...chain, anchor] : chain
  for (let i = 0; i < path.length; i++) {
    if (!validOn(path[i].from, path[i].to, today)) return "dates"
    const up = path[i + 1]
    if (!up) break
    if (!signedBy(path[i], up)) return "signature"
    if (!mayIssue(up.ca, up.pathLen, i)) return "ca"
  }
  return anchor ? "ok" : "trust"
}
