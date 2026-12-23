// Is the code dead? A code expires at the second `expires`, not one second after.
function isExpired(now: number, expires: number): boolean {
  return now >= expires
}
