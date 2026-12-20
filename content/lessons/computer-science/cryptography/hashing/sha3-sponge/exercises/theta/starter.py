# theta: work out the parity of each column, then XOR into every lane the parity of the column to its left and of the column to its right, turned left by one bit.
# The state is 25 hex strings. Lane (x, y) is at index x + 5 * y, so column x is indices x, x+5, x+10, x+15, x+20.
def theta(state):
    a = [lane(h) for h in state]
    c = [0 for x in range(5)]  # c[x]: the five lanes of column x XORed together
    d = [0 for x in range(5)]  # d[x]: c[x - 1] XOR (c[x + 1] turned left by 1). Use % 5 to wrap around
    return [hexlane(a[i] ^ d[i % 5]) for i in range(25)]  # every lane of column x is XORed with d[x]
