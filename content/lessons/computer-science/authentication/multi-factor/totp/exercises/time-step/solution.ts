// Which 30-second step of the clock is this moment in? unix is seconds since 1 January 1970.
function timeStep(unix: number): number {
  return Math.floor(unix / 30)
}
