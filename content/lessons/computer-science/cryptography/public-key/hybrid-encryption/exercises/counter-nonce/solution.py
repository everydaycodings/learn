# A nonce from a counter
# Nothing to import: build the list yourself. (A counter is safe as a nonce here only because the key is new for every package.)
def counter_nonce(index, last):
    return [0] * 7 + list(index.to_bytes(4, "big")) + [1 if last else 0]
