# The Handshake Secret of a handshake with no pre-shared key: Extract(Derive-Secret(Early Secret, "derived", nothing), shared secret). Given to you: extract(salt, ikm) and derive_secret.
def handshake_secret(shared):
    zeros = [0] * 32
    early = extract(zeros, zeros)
    derived = derive_secret(early, "derived", [])
    return extract(derived, shared)
