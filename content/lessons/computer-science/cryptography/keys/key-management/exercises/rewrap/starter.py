# Given: parse_record (the one you wrote), wrap_aad, gcm_seal(key, nonce, aad, plaintext) and gcm_open(key, nonce, aad, locked), which returns None on a bad tag.
# ring is {"primary": ..., "keys": [[version, key], ...]}. Open the wrapped data key with the version the record names, wrap it again under the primary
# with the fresh nonce, and return the new record. The locked file, its nonce and its tag are copied untouched.
# Return None if the record is too short, the version is not in the ring, or the data key does not unwrap.
def rewrap_record(ring, record, context, nonce):
    return None  # replace this
