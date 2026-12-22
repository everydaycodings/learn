// Count the positions where Alice's kept bits and Bob's kept bits differ.
function countErrors(alice: number[], bob: number[]): number {
  let errors = 0
  for (let i = 0; i < alice.length; i++) {
    if (alice[i] !== bob[i]) errors++
  }
  return errors
}
