// Read the payload of a version 1 tenc box (the bytes after its 8-byte header). Return [crypt, skip, ivSize, keyId, constantIv]:
// the pattern from byte 5, the per-sample IV size from byte 7, the key ID as 32 hex characters from byte 8, and the constant IV as hex.
// The constant IV exists only when the box says the track is protected and the per-sample IV size is 0: it is a size byte, then that many bytes
// after the key ID. Otherwise return "" for it.
function readTenc1(b: number[]): (number | string)[] {
  const hex = (x: number[]) => x.map((v) => v.toString(16).padStart(2, "0")).join("")
  const crypt = b[5] >> 4
  const skip = b[5] & 15
  const protectedFlag = b[6]
  const ivSize = b[7]
  const kid = hex(b.slice(8, 24))
  const constant = protectedFlag === 1 && ivSize === 0 ? hex(b.slice(25, 25 + b[24])) : ""
  return [crypt, skip, ivSize, kid, constant]
}
