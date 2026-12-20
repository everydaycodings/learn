def wrap_key(kek, key_id, context, dek, nonce):
    return list(nonce) + gcm_seal(kek, nonce, wrap_aad(key_id, context), dek)
