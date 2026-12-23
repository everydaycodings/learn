// Return [version, flags] from the 4 bytes that follow the header of a full box: one byte of version, three of flags.
function versionAndFlags(bytes: number[]): [number, number] {
  return [bytes[0], bytes[1] * 65536 + bytes[2] * 256 + bytes[3]]
}
