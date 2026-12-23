// Return the start time of every segment described by SegmentTimeline entries [t, d, r], where t may be null.
function timelineTimes(entries: [number | null, number, number][]): number[] {
  const times: number[] = []
  let next = 0
  for (const [t, d, r] of entries) {
    let at = t === null ? next : t
    for (let k = 0; k <= r; k++) {
      times.push(at)
      at += d
    }
    next = at
  }
  return times
}
