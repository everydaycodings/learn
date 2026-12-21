# For every inner pixel, return 4 * pixel minus its left, right, upper and lower neighbours.
# The picture is w wide and h high, row by row. Skip the edge pixels. Go along each row, then down.
def high_pass(px, w, h):
    out = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            pass  # TODO: add the value for the pixel at place y * w + x
    return out
