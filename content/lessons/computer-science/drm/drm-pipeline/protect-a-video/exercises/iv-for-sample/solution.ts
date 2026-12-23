// The first sample's IV is given as 16 hex digits (8 bytes). Sample number i gets that number plus i, as an 8-byte value that wraps to 0 after 2^64 - 1. Return it as 16 hex digits.
function ivForSample(first: string, i: number): string {
  const v = (BigInt("0x" + first) + BigInt(i)) % 2n ** 64n
  return v.toString(16).padStart(16, "0")
}
