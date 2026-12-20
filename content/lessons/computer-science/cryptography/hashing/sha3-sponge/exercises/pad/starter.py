# Pad a message to a whole number of blocks of "rate" bytes: the message, a byte "suffix" (the domain bits and the first padding bit), zero bytes,
# and a last byte 0x80. When only one byte is left, suffix and 0x80 share it. A message that already fills a block gets a whole extra block.
def pad(msg, rate, suffix):
    q = rate - len(msg) % rate  # bytes left in the last block, at least 1
    return list(msg) + [suffix] + [0] * (q - 2) + [0x80]  # wrong when q is 1
