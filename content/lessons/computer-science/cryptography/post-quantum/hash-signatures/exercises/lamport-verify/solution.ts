// pk[i] is the pair of public hashes (hex) for position i. sig is the list of revealed secrets (hex), one per bit.
// Return true only if every secret hashes to the public hash for its bit. sha256, fromHex and toHex are given above.
function verify(pk: string[][], bits: number[], sig: string[]): boolean {
  return sig.length === bits.length && bits.every((b, i) => toHex(sha256(fromHex(sig[i]))) === pk[i][b])
}
