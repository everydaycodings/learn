# What the server keeps for a good key: its id and the SHA-256 hash of its secret piece, never the secret.
# Given to you: sha256Hex(text), which returns the hash as 64 hex characters.
def stored_row(key):
    parts = key.split("_")
    return [parts[2], sha256_hex(parts[3])]
