// Return the new list of nonces the server has seen. Add the nonce only when the request was accepted, and never twice.
function remember(seen: string[], nonce: string, accepted: boolean): string[] {
  return [...seen, nonce] // not finished: only when accepted, and only when it is not in the list already
}
