// Read the subsample list of one senc entry (the bytes after the IV): a 2-byte count, then for each subsample a 2-byte clear size and a
// 4-byte protected size, big end first. Return a list of [clear, protected] pairs.
function readSubsamples(data: number[]): number[][] {
  const out: number[][] = []
  const n = data[0] * 256 + data[1]
  for (let k = 0; k < n; k++) {
    const o = 2 + 6 * k
    out.push([data[o] * 256 + data[o + 1], data[o + 2] * 2 ** 24 + data[o + 3] * 2 ** 16 + data[o + 4] * 256 + data[o + 5]])
  }
  return out
}
