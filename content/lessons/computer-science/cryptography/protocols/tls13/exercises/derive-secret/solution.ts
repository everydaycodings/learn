// Derive-Secret: Expand-Label over the SHA-256 hash of the messages, always 32 bytes long. Given to you: expandLabel and sha256.
function deriveSecret(secret: number[], label: string, messages: number[]): number[] {
  return expandLabel(secret, label, sha256(messages), 32)
}
