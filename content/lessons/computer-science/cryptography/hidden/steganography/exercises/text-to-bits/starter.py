# Turn a list of bytes into a list of bits, each byte's top bit first.
def to_bits(data):
    bits = []
    for byte in data:
        for i in range(7, -1, -1):
            bits.append(0)  # replace the 0
    return bits
