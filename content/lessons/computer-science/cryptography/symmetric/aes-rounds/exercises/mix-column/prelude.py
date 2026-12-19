def xtime(b):
    return ((b << 1) ^ (0x1B if b & 0x80 else 0)) & 0xFF
