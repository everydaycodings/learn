# Put bits[i] in the lowest bit of channels[order[i]]. Return a new list.
# set_low_bit(value, bit) is written above.
def hide_at(channels, bits, order):
    out = channels[:]
    for i, bit in enumerate(bits):
        out[order[i]] = set_low_bit(out[order[i]], bit)
    return out
