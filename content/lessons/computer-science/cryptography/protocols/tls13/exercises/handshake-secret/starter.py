# The Handshake Secret of a handshake with no pre-shared key: Extract(Derive-Secret(Early Secret, "derived", nothing), shared secret). Given to you: extract(salt, ikm) and derive_secret.
def handshake_secret(shared):
    zeros = [0] * 32
    early = extract(zeros, zeros)
    # not finished: make a salt from the early secret, then mix in the shared secret
    return early
