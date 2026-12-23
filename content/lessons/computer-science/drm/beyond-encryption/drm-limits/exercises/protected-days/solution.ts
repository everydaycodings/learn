// Count the days of a title's sales window (release day to release + window) that passed before the first public break on day `broken`.
function protectedDays(release: number, broken: number, window: number): number {
  return Math.max(0, Math.min(broken, release + window) - release)
}
