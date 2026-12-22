# Return the hash of a block: SHA-256 of the previous hash, a bar, the Merkle root, a bar and the nonce, written as text.
# sha is given above.
def block_hash(prev, root, nonce):
    return sha(f"{prev}|{root}|{nonce}")
