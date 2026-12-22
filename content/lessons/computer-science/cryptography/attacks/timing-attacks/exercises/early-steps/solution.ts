// Count the steps an early-exit compare takes: one per pair of characters looked at, stopping after the first pair that differs.
function earlySteps(secret: string, guess: string): number {
  let steps = 0
  for (let i = 0; i < secret.length; i++) {
    steps++
    if (secret[i] !== guess[i]) return steps
  }
  return steps
}
