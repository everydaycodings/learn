// Find the key for message n, and keep the keys of messages we jumped over
// Given to you: chainStep(ck) -> [message key, next chain key].
// ck is the chain key for message number nr, the next one expected. skipped is a list of [number, key] pairs kept for late messages.
// Return [key, new chain key, new nr, new skipped list], or null when the message must be refused.
type Stored = [number, number[]]
function takeKey(ck: number[], nr: number, n: number, skipped: Stored[], maxSkip: number): [number[], number[], number, Stored[]] | null {
  return null // replace this
}
