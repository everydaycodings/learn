// Count the segments where the leak was readable (not "?") and shows the same letter as the session's own schedule.
function matches(leak: string, mine: string): number {
  let n = 0
  for (let s = 0; s < leak.length; s++) if (leak[s] !== "?") n++ // not finished: a readable segment counts only when it agrees with mine
  return n
}
