# Read the header of the box that starts at the first byte of data: a 4-byte size (big end first), then 4 letters. Return [size, type].
def box_header(data):
    size = data[0] * 2**24 + data[1] * 2**16 + data[2] * 2**8 + data[3]
    return [size, "".join(chr(b) for b in data[4:8])]
