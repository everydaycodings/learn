# Decrypt a run of whole blocks in CBC mode. The first block is chained to iv, each later block to the block of ciphertext before it:
# plaintext block = decryptBlock(block) XOR (the previous ciphertext block, or iv for the first). Use the given decryptBlock and xor.
def cbc_decrypt(data, iv):
    out, prev = [], iv
    for i in range(0, len(data) - 15, 16):
        block = data[i:i + 16]
        out += xor(decrypt_block(block), prev)
        # not finished: what should the next block be chained to?
    return out
