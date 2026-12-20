// Open the package, or nothing
// Given to you: decapsulate(enc, sk), deriveKey(shared, enc, pkR), counterNonce(index, last), aeadOpen(key, nonce, aad, blob) and HEADER.
function openPackage(sk: number, pkR: number, enc: number, sealed: number[][]): number[][] | null {
  const shared = decapsulate(enc, sk)
  if (shared === null || sealed.length === 0) return null
  const key = deriveKey(shared, enc, pkR)
  const out: number[][] = []
  for (let i = 0; i < sealed.length; i++) {
    const pt = aeadOpen(key, counterNonce(i, i === sealed.length - 1), HEADER, sealed[i])
    if (pt === null) return null
    out.push(pt)
  }
  return out
}
