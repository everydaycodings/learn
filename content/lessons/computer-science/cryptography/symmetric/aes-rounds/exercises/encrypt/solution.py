# AES-128: encrypt one 16-byte block. The helpers above are already written.
def encrypt(block, key):
    round_keys = key_expansion(key)
    state = add_round_key(block, round_keys[0])  # round 0
    for r in range(1, 10):
        state = sub_bytes(state)
        state = shift_rows(state)
        state = mix_columns(state)
        state = add_round_key(state, round_keys[r])
    state = sub_bytes(state)
    state = shift_rows(state)
    return add_round_key(state, round_keys[10])
