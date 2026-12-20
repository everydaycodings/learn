// ChaCha20 encryption: XOR the message with the keystream. block(key, counter, nonce) gives 64 bytes.
function chachaEncrypt(key: number[], counter: number, nonce: number[], message: number[]): number[] {
  const out: number[] = []
  for (let start = 0; start < message.length; start += 64) {
    const stream = block(key, counter + start / 64, nonce)
    message.slice(start, start + 64).forEach((m, i) => out.push(m ^ stream[i]))
  }
  return out
}
