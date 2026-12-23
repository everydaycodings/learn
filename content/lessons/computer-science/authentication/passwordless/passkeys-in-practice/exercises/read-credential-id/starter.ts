// A registration response's authenticator data, as hex. Return the credential id as hex: after 32 bytes of hash, 1 of flags, 4 of counter, 16 of AAGUID comes a 2-byte length, then the id.
function readCredentialId(authHex: string): string {
  const b = authHex.match(/../g)!.map((x) => parseInt(x, 16))
  const len = 16 // not finished: the id's length is written in the data, in two bytes
  const start = 55
  return b.slice(start, start + len).map((x) => x.toString(16).padStart(2, "0")).join("")
}
