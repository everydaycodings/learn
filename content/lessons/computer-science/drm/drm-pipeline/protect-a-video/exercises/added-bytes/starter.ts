// Count the bytes that saiz, saio and senc add to a segment with n samples, each with an 8-byte IV and no subsamples. saiz is 17 bytes plus one size byte per sample, saio is 20 bytes, senc is 16 bytes plus 8 per sample.
function addedBytes(n: number): number {
  const saiz = 17
  const saio = 20
  const senc = 16 + 8 * n
  return saiz + saio + senc // not finished: saiz lists one size byte for every sample
}
