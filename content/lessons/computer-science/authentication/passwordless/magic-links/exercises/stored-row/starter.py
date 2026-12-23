# What the server keeps for a link: the address, the SHA-256 hash of the token (never the token), the device cookie id and the second the link dies.
# Given to you: sha256_hex(text), which returns the hash as 64 hex characters. A link lives for 600 seconds.
def stored_row(email, token, device, now):
    return [email, token, device, now]  # not finished: which of these must not be stored as it is, and when does the link die?
