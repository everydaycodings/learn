// Say whether a purchase plays on `day`: before `shutdown` the server answers, after it only a license that has not reached its end day `end` (-1 means no end) still works.
function playsOn(day: number, shutdown: number, end: number): boolean {
  if (day < shutdown) return true
  return false // not finished: after the server closes, what decides it?
}
