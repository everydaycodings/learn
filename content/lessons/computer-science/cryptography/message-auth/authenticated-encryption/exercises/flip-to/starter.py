# Change what a counter-mode ciphertext decrypts to, without the key.
# ct is the ciphertext (a list of bytes). Starting at position offset, the plaintext reads old_text. Return a new
# ciphertext that decrypts to new_text there and is the same everywhere else. Both texts have the same length.
def flip_to(ct, offset, old_text, new_text):
    return ct  # replace this
