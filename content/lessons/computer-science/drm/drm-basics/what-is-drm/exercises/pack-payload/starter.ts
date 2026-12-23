// Return what the server wraps, as hex: the 16-byte content key, then the end day as 8 bytes, most significant byte first.
function packPayload(keyHex: string, endDay: number): string {
  return keyHex // not finished: add the end day as 8 bytes, which is 16 hex characters
}
