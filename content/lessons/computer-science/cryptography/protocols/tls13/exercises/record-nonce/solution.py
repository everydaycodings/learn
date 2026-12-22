# The nonce of one record: the record number as 8 bytes, padded on the left with zeros to the IV's length, XORed with the IV.
def record_nonce(iv, seq):
    num = [0, 0, 0, 0] + list(seq.to_bytes(8, "big"))
    return [b ^ n for b, n in zip(iv, num)]
