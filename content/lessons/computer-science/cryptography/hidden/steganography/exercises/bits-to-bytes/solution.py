# Turn a list of bits (top bit first) into bytes, eight bits per byte.
def bits_to_bytes(bits):
    data = []
    for k in range(0, len(bits) - 7, 8):
        value = 0
        for i in range(8):
            value = value * 2 + bits[k + i]
        data.append(value)
    return data
