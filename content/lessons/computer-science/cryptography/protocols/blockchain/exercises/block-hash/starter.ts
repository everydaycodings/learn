// Return the hash of a block: SHA-256 of the previous hash, a bar, the Merkle root, a bar and the nonce, written as text.
// sha is given above.
function blockHash(prev: string, root: string, nonce: number): string {
  return "" // not finished: build the text prev|root|nonce and hash it
}
