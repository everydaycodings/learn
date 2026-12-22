// Expand-Label: HKDF-Expand with the HkdfLabel as info. Given to you: hkdfLabel and hkdfExpand(prk, info, length).
function expandLabel(secret: number[], label: string, context: number[], length: number): number[] {
  return hkdfExpand(secret, hkdfLabel(label, context, length), length)
}
