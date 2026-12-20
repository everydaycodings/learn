# Alice's side: the capsule
# Given to you: modPow(base, exp, m), and the constants P (the clock, 23) and G (the base, 5).
def encapsulate(pk_r, e):
    return [mod_pow(G, e, P), mod_pow(pk_r, e, P)]
