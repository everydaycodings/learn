# Return the CRC-8 (polynomial 7, start 0) of a list of bytes: for each byte XOR it into c, then eight times shift c left and, when a 1 fell off the top, XOR in 7. Keep c below 256.
def crc8(data):
    c = 0
    for b in data:
        c ^= b
        for _ in range(8):
            c = ((c << 1) ^ 0x07) & 0xFF if c & 0x80 else (c << 1) & 0xFF
    return c
