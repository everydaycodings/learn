# Is (R, s) a good signature for public key Q? The challenge e is given.
# add(p, q) and multiply(k, p) are given. Points are [x, y]; G is the generator.
def check_signature(Q, R, e, s):
    left = multiply(s, G)
    right = add(R, multiply(e, Q))
    return left == right
