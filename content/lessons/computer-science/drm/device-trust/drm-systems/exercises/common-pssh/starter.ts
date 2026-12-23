// Build the W3C common pssh box for one key ID and return it as hex. The box is: a 4-byte size (the whole box), the letters pssh, a version byte 1 and 3 flag bytes of 0,
// the 16-byte system ID 1077efecc0b24d02ace33c1e52e2fb4b, a 4-byte count of key IDs, the key IDs, and a 4-byte data size of 0. Numbers are big-endian.
function commonPssh(kid: string): string {
  const u32 = (n: number) => n.toString(16).padStart(8, "0")
  const systemId = "1077efecc0b24d02ace33c1e52e2fb4b"
  const body = "01000000" + systemId + u32(0) // not finished: version 1 lists its key IDs here. How many, and where are they?
  return u32(8 + body.length / 2) + "70737368" + body // the size counts its own 8 bytes
}
