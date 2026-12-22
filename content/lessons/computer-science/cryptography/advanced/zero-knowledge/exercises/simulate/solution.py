# Return the commitment t that makes (t, c, s) pass the check, without knowing the secret.
def simulate(y, c, s):
    return modpow(G, s, P) * modpow(y, (Q - c) % Q, P) % P
