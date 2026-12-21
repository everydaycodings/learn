// Check a chain the way a browser does. chain[0] is the leaf, then the intermediates the server sent. store holds the roots you trust.
// Return "ok", or the first problem: "name", "dates", "signature", "ca" or "trust".
// Given: validOn, hostMatches, signedBy and mayIssue from the earlier exercises.
function checkChain(chain: Cert[], host: string, today: string, store: Cert[]): string {
  return "ok"
}
