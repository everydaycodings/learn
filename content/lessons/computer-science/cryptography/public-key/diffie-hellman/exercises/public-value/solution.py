# The number Alice or Bob sends in public: g to the power of their secret, on the clock of p.
def public_value(g, secret, p):
    return mod_pow(g, secret, p)
