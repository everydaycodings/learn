// Seal the package
// Given to you: encapsulate(pkR, e), deriveKey(shared, enc, pkR), counterNonce(index, last), aeadSeal(key, nonce, aad, pt) and HEADER, the file name as bytes.
function sealPackage(pkR: number, e: number, chunks: number[][]): [number, number[][]] {
  const [enc, shared] = encapsulate(pkR, e)
  const key = deriveKey(shared, enc, pkR)
  const sealed = chunks.map((c, i) => aeadSeal(key, counterNonce(i, i === chunks.length - 1), HEADER, c))
  return [enc, sealed]
}
