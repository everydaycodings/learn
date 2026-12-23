function checksum(text: string): string {
  let c = 0xffffffff
  for (const b of new TextEncoder().encode(text)) {
    c ^= b
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1
  }
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0")
}
