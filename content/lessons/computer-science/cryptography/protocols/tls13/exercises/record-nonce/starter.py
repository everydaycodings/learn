# The nonce of one record: the record number as 8 bytes, padded on the left with zeros to the IV's length, XORed with the IV.
def record_nonce(iv, seq):
    # not finished: write seq as 8 bytes (high byte first), line it up with the last 8 bytes of the IV, XOR
    return iv
