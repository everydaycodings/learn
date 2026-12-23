# Read a tenc box's payload (the bytes after its 8-byte header): 4 bytes of version and flags, 2 reserved bytes, then default_isProtected,
# default_Per_Sample_IV_Size, and the 16-byte default key ID. Return [is_protected, iv_size, key_id_hex].
def read_tenc(p):
    return [p[6], p[7], to_hex(p[8:24])]
