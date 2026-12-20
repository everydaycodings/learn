# Alice has secret a, Bob has secret b. Return [A, B, alice_result, bob_result].
def agree(g, p, a, b):
    A = mod_pow(g, a, p)
    B = mod_pow(g, b, p)
    return [A, B, mod_pow(B, a, p), mod_pow(A, b, p)]
