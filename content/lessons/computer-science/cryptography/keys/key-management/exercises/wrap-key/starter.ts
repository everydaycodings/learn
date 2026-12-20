// Given: gcmSeal(key, nonce, aad, plaintext), AES-GCM that returns the locked bytes with the 16-byte tag on the end,
// and wrapAad(keyId, context) from the first exercise.
// Wrap a data key: lock it under the main key, with the version and the context as associated data.
// Return the nonce, then the locked key and tag (12 + 16 + 16 = 44 bytes).
function wrapKey(kek: number[], keyId: number, context: string, dek: number[], nonce: number[]): number[] {
  return [] // replace this
}
