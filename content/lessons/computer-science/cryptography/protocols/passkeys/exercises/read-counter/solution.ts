// Authenticator data: 32 bytes of site hash, 1 byte of flags, then the signature counter in 4 bytes, biggest byte first.
// Return the counter, or -1 when the data is shorter than 37 bytes.
function readCounter(authData: number[]): number {
  if (authData.length < 37) return -1
  return ((authData[33] * 256 + authData[34]) * 256 + authData[35]) * 256 + authData[36]
}
