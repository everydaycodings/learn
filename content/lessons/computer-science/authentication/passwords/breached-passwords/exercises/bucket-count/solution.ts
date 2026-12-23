// How many different prefixes of this many hex characters exist: each character has 16 values, so 16 to the power of the length.
function bucketCount(chars: number): number {
  return 16 ** chars
}
