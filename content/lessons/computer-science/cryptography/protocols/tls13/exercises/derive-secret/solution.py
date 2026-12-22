# Derive-Secret: Expand-Label over the SHA-256 hash of the messages, always 32 bytes long. Given to you: expand_label and sha256.
def derive_secret(secret, label, messages):
    return expand_label(secret, label, sha256(messages), 32)
