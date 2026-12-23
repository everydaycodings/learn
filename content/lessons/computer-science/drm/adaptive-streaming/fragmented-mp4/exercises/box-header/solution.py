# Return [size, type] from the first 8 bytes of a box: a 32-bit big-endian size, then four letters.
def box_header(data):
    size = data[0] * 16777216 + data[1] * 65536 + data[2] * 256 + data[3]
    kind = bytes(data[4:8]).decode("latin-1")
    return [size, kind]
