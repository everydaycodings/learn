# chi: every lane is XORed with (NOT its right neighbour) AND (the neighbour after that), all inside the same row of five lanes.
# Row y holds indices 5y .. 5y + 4. The neighbours wrap around inside the row. In Python, NOT gives a negative number, so use "& MASK".
def chi(state):
    b = [lane(h) for h in state]
    out = []
    for i in range(25):
        row, x = i - i % 5, i % 5
        # the lane to the right is b[row + (x + 1) % 5], the next one is b[row + (x + 2) % 5]
        out.append(hexlane(b[i]))
    return out
