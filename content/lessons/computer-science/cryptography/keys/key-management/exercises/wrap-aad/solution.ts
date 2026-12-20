function wrapAad(keyId: number, context: string): number[] {
  return [keyId, ...new TextEncoder().encode(context)]
}
