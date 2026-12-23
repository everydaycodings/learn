// Count the days of a title's sales window (release day to release + window) that passed before the first public break on day `broken`.
function protectedDays(release: number, broken: number, window: number): number {
  return broken - release // not finished: what if the break comes after the window, or before the release?
}
