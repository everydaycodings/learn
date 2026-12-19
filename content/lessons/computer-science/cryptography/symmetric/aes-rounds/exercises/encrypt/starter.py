# AES-128: encrypt one 16-byte block. The helpers above are already written.
def encrypt(block, key):
    round_keys = key_expansion(key)
    state = add_round_key(block, round_keys[0])  # round 0
    # TODO: rounds 1 to 9: sub_bytes, shift_rows, mix_columns, add_round_key with round_keys[r].
    # TODO: round 10: sub_bytes, shift_rows, add_round_key with round_keys[10]. No mix_columns.
    return state
