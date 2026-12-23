// A sample is sampleSize bytes. Return "ok" when its subsamples (clear + protected, each) add up to exactly that, otherwise
// "subsamples cover N bytes, sample is M bytes" with N the total of the subsamples and M the sample size.
function checkSubsamples(sampleSize: number, subsamples: number[][]): string {
  const total = subsamples.reduce((a, [clear, prot]) => a + clear + prot, 0)
  return total === sampleSize ? "ok" : `subsamples cover ${total} bytes, sample is ${sampleSize} bytes`
}
