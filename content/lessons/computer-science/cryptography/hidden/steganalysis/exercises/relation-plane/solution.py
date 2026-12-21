# For each pixel (three values in a row: red, green, blue) give the last bit of red XOR the last bit of green.
# Return one 0 or 1 per pixel.
def relation_plane(values):
    out = []
    for i in range(0, len(values) - 2, 3):
        out.append((values[i] ^ values[i + 1]) & 1)
    return out
