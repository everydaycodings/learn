# Return what the server wraps, as hex: the 16-byte content key, then the end day as 8 bytes, most significant byte first.
def pack_payload(key_hex, end_day):
    return key_hex + format(end_day, "016x")
