// Return the key that turns this ciphertext into `wanted`. xorMessages is already defined for you.
function keyFor(cipher: number[], wanted: number[]): number[] {
  return xorMessages(cipher, wanted)
}
