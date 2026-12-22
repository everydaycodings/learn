# Return True when the last block (16 bytes) ends in valid PKCS#7 padding: the last byte N is 1 to 16, and the last N bytes are all N.
def valid_padding(block):
    n = block[15]
    # not finished: check the range of n, then check every one of the last n bytes
    return True
