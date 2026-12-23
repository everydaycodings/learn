// Return how many seconds the license lasts: a stream gets at most 21600 seconds, a download gets the whole time left.
function licenseSeconds(rentedAt: number, firstPlay: number | null, now: number, offline: boolean): number {
  if (offline && firstPlay === null) return rentedAt + 30 * 86400 - now
  const left = (firstPlay ?? now) + 48 * 3600 - now
  return offline ? left : Math.min(21600, left)
}
