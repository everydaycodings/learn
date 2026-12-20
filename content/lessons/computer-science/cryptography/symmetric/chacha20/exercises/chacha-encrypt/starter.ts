// ChaCha20 encryption: XOR the message with the keystream. block(key, counter, nonce) gives 64 bytes.
function chachaEncrypt(key: number[], counter: number, nonce: number[], message: number[]): number[] {
  const out: number[] = []
  for (let start = 0; start < message.length; start += 64) {
    // TODO: get the keystream for this block (counter goes up by one for each block)
    // TODO: XOR up to 64 message bytes with it and push them onto out
  }
  return out
}
