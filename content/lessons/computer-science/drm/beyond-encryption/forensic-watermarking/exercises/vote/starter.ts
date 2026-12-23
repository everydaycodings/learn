// Count the readings that say A and the readings that say B (a question mark counts for neither). Return 1 if B has more, 0 if A has more, and -1 when they tie or nothing was read.
function vote(readings: string[]): number {
  const a = readings.filter((r) => r === "A").length
  const b = readings.filter((r) => r === "B").length
  return b > a ? 1 : 0 // not finished: what if A and B are level, or nothing was read?
}
