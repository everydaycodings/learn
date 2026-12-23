// Which keys work at time `now`? A key works from its `from` time up to but not including its `until` time (null means it never ends), and not if it is revoked.
// Return the ids of the keys that work, in the order given.
function acceptedKeys(keys: { id: string; from: number; until: number | null; revoked: boolean }[], now: number): string[] {
  return keys.filter((k) => now >= k.from && (k.until === null || now < k.until) && !k.revoked).map((k) => k.id)
}
