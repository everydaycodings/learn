# rho and pi together: lane (x, y) is turned left by RHO[x + 5 * y] bits and moved to position (y, 2x + 3y mod 5).
def rho_pi(state):
    a = [lane(h) for h in state]
    b = [0] * 25
    for x in range(5):
        for y in range(5):
            pass  # turn a[x + 5 * y] with rotl64, and store it in b at index y + 5 * ((2 * x + 3 * y) % 5)
    return [hexlane(v) for v in b]
