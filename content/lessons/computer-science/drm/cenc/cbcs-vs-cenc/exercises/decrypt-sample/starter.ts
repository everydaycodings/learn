// Decrypt a whole cbcs sample. Each subsample is [clear, protected]: skip its clear bytes, then decrypt its protected bytes with decryptSubsample.
// The CBC chain starts again at the constant IV in every subsample.
function decryptSample(sample: number[], subsamples: number[][], crypt: number, skip: number, iv: number[]): number[] {
  const out = sample.slice()
  let o = 0
  for (const [clear, prot] of subsamples) {
    o += clear
    // not finished: decrypt this subsample's protected bytes, put them back, and move on past them
    o += prot
  }
  return out
}
