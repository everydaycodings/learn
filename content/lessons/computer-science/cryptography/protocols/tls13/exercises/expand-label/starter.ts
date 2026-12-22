// Expand-Label: HKDF-Expand with the HkdfLabel as info. Given to you: hkdfLabel and hkdfExpand(prk, info, length).
function expandLabel(secret: number[], label: string, context: number[], length: number): number[] {
  // not finished: which key and which info string go into hkdfExpand?
  return hkdfExpand(secret, [], length)
}
