# Given: gcm_seal(key, nonce, aad, plaintext), AES-GCM that returns the locked bytes with the 16-byte tag on the end,
# and wrap_aad(key_id, context) from the first exercise.
# Wrap a data key: lock it under the main key, with the version and the context as associated data.
# Return the nonce, then the locked key and tag (12 + 16 + 16 = 44 bytes).
def wrap_key(kek, key_id, context, dek, nonce):
    return []  # replace this
