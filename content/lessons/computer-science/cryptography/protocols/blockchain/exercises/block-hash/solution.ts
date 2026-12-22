// Return the hash of a block: SHA-256 of the previous hash, a bar, the Merkle root, a bar and the nonce, written as text.
// sha is given above.
function blockHash(prev: string, root: string, nonce: number): string {
  return sha(`${prev}|${root}|${nonce}`)
}
