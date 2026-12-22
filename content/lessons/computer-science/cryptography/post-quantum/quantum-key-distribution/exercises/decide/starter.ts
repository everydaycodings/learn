// Alice and Bob compared `sample` kept bits and found `errors` that differ. Return "keep" if errors per thousand is at most limit, else "abort".
// An empty sample proves nothing, so it also gives "abort".
function decide(errors: number, sample: number, limit: number): string {
  // not finished: errors per thousand is errors * 1000 / sample, rounded down
  return "keep"
}
