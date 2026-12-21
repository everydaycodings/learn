// Find the key for message n, and keep the keys of messages we jumped over
// Given to you: chainStep(ck) -> [message key, next chain key].
// ck is the chain key for message number nr, the next one expected. skipped is a list of [number, key] pairs kept for late messages.
// Return [key, new chain key, new nr, new skipped list], or null when the message must be refused.
type Stored = [number, number[]]
function takeKey(ck: number[], nr: number, n: number, skipped: Stored[], maxSkip: number): [number[], number[], number, Stored[]] | null {
  const at = skipped.findIndex(([i]) => i === n)
  if (at >= 0) return [skipped[at][1], ck, nr, skipped.filter((_, i) => i !== at)]
  if (n < nr || n - nr > maxSkip) return null
  const stored = [...skipped]
  while (nr < n) {
    const [mk, next] = chainStep(ck)
    stored.push([nr, mk])
    ck = next
    nr++
  }
  const [mk, next] = chainStep(ck)
  return [mk, next, nr + 1, stored]
}
