# Read the header of the box that starts at the first byte of data: a 4-byte size (big end first), then 4 letters. Return [size, type].
def box_header(data):
    return [0, ""]  # not finished: how do four bytes make one number, and which four bytes are the letters?
