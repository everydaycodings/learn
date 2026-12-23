// Read the subsample list of one senc entry (the bytes after the IV): a 2-byte count, then for each subsample a 2-byte clear size and a
// 4-byte protected size, big end first. Return a list of [clear, protected] pairs.
function readSubsamples(data: number[]): number[][] {
  const out: number[][] = []
  const n = data[0] * 256 + data[1]
  for (let k = 0; k < n; k++) {
    // not finished: where does subsample k start, and how many bytes are the clear size and the protected size?
  }
  return out
}
