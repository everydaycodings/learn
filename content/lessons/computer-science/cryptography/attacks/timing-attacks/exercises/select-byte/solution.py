# Pick a when flag is 1 and b when flag is 0, with no if: build a mask of all ones or all zeros and use XOR and AND.
def select_byte(flag, a, b):
    mask = (0 - flag) & 255
    return b ^ ((a ^ b) & mask)
