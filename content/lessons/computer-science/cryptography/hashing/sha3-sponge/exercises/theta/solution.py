def theta(state):
    a = [lane(h) for h in state]
    c = [a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20] for x in range(5)]
    d = [c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1) for x in range(5)]
    return [hexlane(a[i] ^ d[i % 5]) for i in range(25)]
