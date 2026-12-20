// The smallest x >= 1 with g to the power x equal to target, on the clock of p. -1 if there is none.
function discreteLog(g: number, target: number, p: number): number {
  let power = 1
  for (let x = 1; x < p; x++) {
    power = (power * g) % p
    if (power === target) return x
  }
  return -1
}
