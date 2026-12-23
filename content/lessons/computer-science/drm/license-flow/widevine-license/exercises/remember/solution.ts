// Return the new list of nonces the server has seen. Add the nonce only when the request was accepted, and never twice.
function remember(seen: string[], nonce: string, accepted: boolean): string[] {
  return accepted && !seen.includes(nonce) ? [...seen, nonce] : seen
}
