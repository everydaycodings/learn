// The toy generator: next = (21 * state + 7) mod 100. Return the next state.
function lcgStep(state: number): number {
  return (21 * state + 7) % 100
}
