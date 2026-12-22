// Derive-Secret: Expand-Label over the SHA-256 hash of the messages, always 32 bytes long. Given to you: expandLabel and sha256.
function deriveSecret(secret: number[], label: string, messages: number[]): number[] {
  // not finished: what is the context, and how long is the answer?
  return expandLabel(secret, label, [], 32)
}
