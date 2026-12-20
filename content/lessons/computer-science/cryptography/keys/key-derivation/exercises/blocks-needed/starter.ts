// How many HMAC calls does Expand make to give `length` bytes? One per 32 bytes, rounded up. Return -1 when HKDF would refuse: more than 255 blocks.
function blocksNeeded(length: number): number {
  return 0 // replace this
}
