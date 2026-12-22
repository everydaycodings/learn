# Derive-Secret: Expand-Label over the SHA-256 hash of the messages, always 32 bytes long. Given to you: expand_label and sha256.
def derive_secret(secret, label, messages):
    # not finished: what is the context, and how long is the answer?
    return expand_label(secret, label, [], 32)
