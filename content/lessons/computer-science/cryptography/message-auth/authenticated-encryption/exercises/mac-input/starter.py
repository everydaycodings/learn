# The bytes the tag must cover. Given to you: be64(n), a number as 8 bytes.
# Return the header, then the nonce, then the ciphertext, then the header length as 8 bytes, then the ciphertext length as 8 bytes.
def mac_input(header, nonce, ct):
    return ct  # replace this
