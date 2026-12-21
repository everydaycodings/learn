# Authenticator data: 32 bytes of site hash, 1 byte of flags, then the signature counter in 4 bytes, biggest byte first.
# Return the counter, or -1 when the data is shorter than 37 bytes.
def read_counter(auth_data):
    if len(auth_data) < 37:
        return -1
    return ((auth_data[33] * 256 + auth_data[34]) * 256 + auth_data[35]) * 256 + auth_data[36]
