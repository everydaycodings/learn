# Replace each byte of the state with its S-box entry: SBOX[byte].
def sub_bytes(state):
    return [SBOX[b] for b in state]
