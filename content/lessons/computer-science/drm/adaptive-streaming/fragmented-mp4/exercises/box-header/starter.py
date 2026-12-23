# Return [size, type] from the first 8 bytes of a box: a 32-bit big-endian size, then four letters.
def box_header(data):
    size = 0  # not finished: how do four bytes, biggest digit first, make one number?
    kind = ""  # not finished: which four bytes are the letters, and how do bytes become letters?
    return [size, kind]
