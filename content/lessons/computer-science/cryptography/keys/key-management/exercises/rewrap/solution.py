def rewrap_record(ring, record, context, nonce):
    p = parse_record(record)
    if p is None:
        return None
    key_id, wrapped, data_nonce, locked, tag = p
    keys = {i: k for i, k in ring["keys"]}
    if key_id not in keys or ring["primary"] not in keys:
        return None
    dek = gcm_open(keys[key_id], wrapped[:12], wrap_aad(key_id, context), wrapped[12:])
    if dek is None:
        return None
    fresh = list(nonce) + gcm_seal(keys[ring["primary"]], nonce, wrap_aad(ring["primary"], context), dek)
    return [ring["primary"]] + fresh + data_nonce + locked + tag
