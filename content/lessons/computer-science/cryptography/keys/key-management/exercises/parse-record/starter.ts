// A stored record is: 1 byte key version, 44 bytes wrapped key, 12 bytes file nonce, the locked file, a 16-byte tag.
// Return [keyId, wrapped, dataNonce, lockedFile, tag] as lists of bytes, or null if the record is shorter than 73 bytes.
function parseRecord(record: number[]): (number | number[])[] | null {
  return null // replace this
}
