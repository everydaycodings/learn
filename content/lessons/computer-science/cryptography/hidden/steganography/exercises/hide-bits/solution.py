# Put bits[0] in the lowest bit of channels[0], bits[1] in channels[1], and so on. Return a new list.
# set_low_bit(value, bit) is written above.
def hide_bits(channels, bits):
    return [set_low_bit(value, bits[i]) if i < len(bits) else value for i, value in enumerate(channels)]
