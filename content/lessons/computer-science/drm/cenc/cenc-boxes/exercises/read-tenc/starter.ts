// Read a tenc box's payload (the bytes after its 8-byte header): 4 bytes of version and flags, 2 reserved bytes, then default_isProtected,
// default_Per_Sample_IV_Size, and the 16-byte default key ID. Return [isProtected, ivSize, keyIdHex].
function readTenc(p: number[]): [number, number, string] {
  return [0, 0, ""] // not finished: which positions hold the flag, the IV size and the key ID? Count the bytes before each.
}
