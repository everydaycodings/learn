// May a page on this host use a passkey whose RP ID is rpId? Yes when rpId is the host itself or a parent domain of it, and rpId is not a public suffix.
function rpIdAllows(rpId: string, host: string): boolean {
  if (!rpId || SUFFIXES.includes(rpId)) return false
  return host === rpId || host.endsWith("." + rpId)
}
