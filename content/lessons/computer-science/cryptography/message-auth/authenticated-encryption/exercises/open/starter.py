# Open an encrypt-then-MAC message. Given to you: ctr(data, nonce), mac_of(bytes), mac_input(header, nonce, ct)
# and same_bytes(a, b), a comparison that takes the same time wherever the two lists differ.
# Return the plaintext, or None if the tag does not fit. Do not decrypt anything unless it fits.
def open_etm(header, nonce, ct, tag):
    return ctr(ct, nonce)  # replace this
