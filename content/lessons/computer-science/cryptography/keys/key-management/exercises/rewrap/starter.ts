// Given: parseRecord (the one you wrote), wrapAad, gcmSeal(key, nonce, aad, plaintext) and gcmOpen(key, nonce, aad, locked), which returns null on a bad tag.
// ring is { primary, keys: [[version, key], ...] }. Open the wrapped data key with the version the record names, wrap it again under the primary
// with the fresh nonce, and return the new record. The locked file, its nonce and its tag are copied untouched.
// Return null if the record is too short, the version is not in the ring, or the data key does not unwrap.
function rewrapRecord(ring: { primary: number; keys: [number, number[]][] }, record: number[], context: string, nonce: number[]): number[] | null {
  return null // replace this
}
