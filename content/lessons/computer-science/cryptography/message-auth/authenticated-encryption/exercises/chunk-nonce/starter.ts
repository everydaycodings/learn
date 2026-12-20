// The nonce for one chunk of a long file: the 7-byte prefix shared by the whole file, then the chunk number as
// 4 bytes (most significant first), then one byte that is 1 for the last chunk and 0 for every other. 12 bytes in all.
function chunkNonce(prefix: number[], index: number, last: boolean): number[] {
  return prefix // replace this
}
