# Bob's side: open the capsule
# Given to you: modPow(base, exp, m), and the constants P (the clock, 23) and G (the base, 5).
def decapsulate(enc, sk):
    if enc < 2 or enc > P - 2:
        return None
    return mod_pow(enc, sk, P)
