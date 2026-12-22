# Dynamic truncation: take 4 bytes of the 20-byte HMAC, picked by its last byte, with the top bit cleared. Return the number they make.
def truncate(digest):
    offset = digest[-1] & 0x0F
    return ((digest[offset] & 0x7F) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3]
