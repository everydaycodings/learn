# A stored record is: 1 byte key version, 44 bytes wrapped key, 12 bytes file nonce, the locked file, a 16-byte tag.
# Return [key_id, wrapped, data_nonce, locked_file, tag] as lists of bytes, or None if the record is shorter than 73 bytes.
def parse_record(record):
    return None  # replace this
