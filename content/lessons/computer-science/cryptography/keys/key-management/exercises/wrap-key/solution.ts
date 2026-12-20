function wrapKey(kek: number[], keyId: number, context: string, dek: number[], nonce: number[]): number[] {
  return [...nonce, ...gcmSeal(kek, nonce, wrapAad(keyId, context), dek)]
}
