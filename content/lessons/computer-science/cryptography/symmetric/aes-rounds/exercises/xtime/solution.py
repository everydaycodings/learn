# Multiply a byte by 2 in AES's arithmetic. The answer is a byte, 0 to 255.
def xtime(b):
    return ((b << 1) ^ (0x1B if b & 0x80 else 0)) & 0xFF
