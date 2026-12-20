def chi(state):
    b = [lane(h) for h in state]
    out = []
    for i in range(25):
        row, x = i - i % 5, i % 5
        out.append(hexlane(b[i] ^ (~b[row + (x + 1) % 5] & MASK & b[row + (x + 2) % 5])))
    return out
