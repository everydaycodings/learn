function rewrapRecord(ring: { primary: number; keys: [number, number[]][] }, record: number[], context: string, nonce: number[]): number[] | null {
  const p = parseRecord(record)
  if (!p) return null
  const [keyId, wrapped, dataNonce, locked, tag] = p as [number, number[], number[], number[], number[]]
  const old = ring.keys.find(([id]) => id === keyId)
  const next = ring.keys.find(([id]) => id === ring.primary)
  if (!old || !next) return null
  const dek = gcmOpen(old[1], wrapped.slice(0, 12), wrapAad(keyId, context), wrapped.slice(12))
  if (!dek) return null
  const fresh = [...nonce, ...gcmSeal(next[1], nonce, wrapAad(ring.primary, context), dek)]
  return [ring.primary, ...fresh, ...dataNonce, ...locked, ...tag]
}
