# Turn a list of bits (top bit first) into bytes, eight bits per byte.
def bits_to_bytes(bits):
    data = []
    for k in range(0, len(bits) - 7, 8):
        value = 0
        # TODO: for the eight bits bits[k] to bits[k + 7], do value = value * 2 + bit
        data.append(value)
    return data
