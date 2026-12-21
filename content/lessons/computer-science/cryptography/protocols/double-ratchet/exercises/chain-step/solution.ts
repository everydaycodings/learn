// One step of the chain
// Given to you: hmacSha256(key, message). Keys and messages are lists of bytes (numbers 0 to 255).
function chainStep(ck: number[]): [number[], number[]] {
  return [hmacSha256(ck, [1]), hmacSha256(ck, [2])]
}
