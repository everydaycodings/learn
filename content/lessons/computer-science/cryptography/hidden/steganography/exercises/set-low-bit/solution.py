# Return value with its lowest bit replaced by bit (0 or 1).
# 254 is 11111110: the AND clears the lowest bit, the OR puts bit there.
def set_low_bit(value, bit):
    return (value & 254) | bit
