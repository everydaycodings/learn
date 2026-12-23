// Given the keystream for one sample (as many bytes as it has protected bytes), decrypt it: XOR each protected byte with the next
// keystream byte, in order, across all the subsamples. Clear bytes stay as they are. With no subsamples listed, the whole sample is protected.
function decryptSample(sample: number[], subsamples: number[][], keystream: number[]): number[] {
  const out = sample.slice()
  const ranges = subsamples.length ? subsamples : [[0, sample.length]]
  let pos = 0
  let used = 0
  for (const [clear, prot] of ranges) {
    pos += clear
    for (let i = 0; i < prot; i++) out[pos++] ^= keystream[used++]
  }
  return out
}
