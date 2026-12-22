// Alice and Bob compared `sample` kept bits and found `errors` that differ. Return "keep" if errors per thousand is at most limit, else "abort".
// An empty sample proves nothing, so it also gives "abort".
function decide(errors: number, sample: number, limit: number): string {
  if (sample <= 0) return "abort"
  return Math.floor((errors * 1000) / sample) <= limit ? "keep" : "abort"
}
