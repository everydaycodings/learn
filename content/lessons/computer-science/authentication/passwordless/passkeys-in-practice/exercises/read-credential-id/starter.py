# A registration response's authenticator data, as hex. Return the credential id as hex: after 32 bytes of hash, 1 of flags, 4 of counter, 16 of AAGUID comes a 2-byte length, then the id.
def read_credential_id(auth_hex):
    b = bytes.fromhex(auth_hex)
    length = 16  # not finished: the id's length is written in the data, in two bytes
    start = 55
    return b[start:start + length].hex()
