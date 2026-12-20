// pad, compress and H0 (the eight start words) are written above. Return 32 bytes.
function sha256(msg: number[]): number[] {
  const padded = pad(msg)
  let H = H0.slice()
  // TODO: for each 64-byte block of padded, make 16 words (biggest byte first) and set H = compress(H, words)
  // TODO: turn the 8 words of H into 32 bytes, biggest byte first
  return []
}
