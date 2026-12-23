// Return how many seconds the license lasts: a stream gets at most 21600 seconds, a download gets the whole time left.
function licenseSeconds(rentedAt: number, firstPlay: number | null, now: number, offline: boolean): number {
  return 21600 // not finished: a license never outlasts the rental, and a download is different
}
