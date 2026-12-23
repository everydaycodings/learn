# Return what the server wraps, as hex: the 16-byte content key, then the end day as 8 bytes, most significant byte first.
def pack_payload(key_hex, end_day):
    return key_hex  # not finished: add the end day as 8 bytes, which is 16 hex characters
