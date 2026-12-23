# Return the 16-byte counter block as 32 hex characters: the 8-byte IV, then n as 8 bytes, most significant byte first.
def counter_block(iv_hex, n):
    return iv_hex  # not finished: add n as 8 bytes, which is 16 hex characters
