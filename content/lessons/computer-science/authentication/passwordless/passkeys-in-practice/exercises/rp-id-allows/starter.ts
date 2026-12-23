// May a page on this host use a passkey whose RP ID is rpId? Yes when rpId is the host itself or a parent domain of it, and rpId is not a public suffix.
function rpIdAllows(rpId: string, host: string): boolean {
  return host === rpId || host.endsWith(rpId) // not finished: does "notexample.com" belong to example.com? and what about rpId "com"?
}
