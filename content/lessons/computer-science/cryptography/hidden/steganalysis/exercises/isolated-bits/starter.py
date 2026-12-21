# Count the bits that differ from both the bit on their left and the bit on their right, in the same row.
# `bits` holds rows of `width` bits one after another. The first and last bit of a row never count.
def isolated_bits(bits, width):
    count = 0
    for i in range(len(bits)):
        x = i % width
        if 0 < x < width - 1:
            count += 0  # replace 0: count it when bits[i] differs from both neighbours
    return count
