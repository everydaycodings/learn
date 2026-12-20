def rho_pi(state):
    a = [lane(h) for h in state]
    b = [0] * 25
    for x in range(5):
        for y in range(5):
            b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl64(a[x + 5 * y], RHO[x + 5 * y])
    return [hexlane(v) for v in b]
