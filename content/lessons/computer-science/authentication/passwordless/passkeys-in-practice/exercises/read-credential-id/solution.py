# A registration response's authenticator data, as hex. Return the credential id as hex: after 32 bytes of hash, 1 of flags, 4 of counter, 16 of AAGUID comes a 2-byte length, then the id.
def read_credential_id(auth_hex):
    b = bytes.fromhex(auth_hex)
    length = b[53] * 256 + b[54]
    start = 55
    return b[start:start + length].hex()
