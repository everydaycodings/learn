// Return true while the rental can still be played: 30 days to start (from renting), then 48 hours (from the first play).
function rentalOpen(rentedAt: number, firstPlay: number | null, now: number): boolean {
  if (firstPlay === null) return now < rentedAt + 30 * 86400
  return now < firstPlay + 48 * 3600
}
