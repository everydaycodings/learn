// Return the time in whole milliseconds (rounded down) for a count of ticks, at a timescale of ticks per second.
function ticksToMs(ticks: number, timescale: number): number {
  return Math.floor((ticks * 1000) / timescale)
}
