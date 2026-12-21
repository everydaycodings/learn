// Authenticator data: 32 bytes of site hash, 1 byte of flags, then the signature counter in 4 bytes, biggest byte first.
// Return the counter, or -1 when the data is shorter than 37 bytes.
function readCounter(authData: number[]): number {
  return 0 // replace this
}
