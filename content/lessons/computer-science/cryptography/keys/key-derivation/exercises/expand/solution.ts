// HKDF-Expand. Given to you: hmacSha256(key, message). Block i is HMAC(prk, previous block + info + [i]), with i counting 1, 2, 3 and the first previous block empty.
// Join the blocks and keep the first `length` bytes.
function expand(prk: number[], info: number[], length: number): number[] {
  const out: number[] = []
  let block: number[] = []
  for (let i = 1; out.length < length; i++) {
    block = hmacSha256(prk, [...block, ...info, i])
    out.push(...block)
  }
  return out.slice(0, length)
}
