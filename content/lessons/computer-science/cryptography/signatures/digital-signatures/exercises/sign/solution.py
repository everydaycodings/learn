# Sign with private key d, nonce k and challenge e. add and multiply are given; G is the generator.
# Return [R.x, R.y, s].
def sign(d, k, e):
    R = multiply(k, G)
    s = (k + e * d) % 19
    return [R[0], R[1], s]
