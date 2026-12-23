# Make a key: exa, the environment, the id and the secret joined by underscores, then an underscore and the checksum of everything before it.
# Given to you: checksum(text), which returns the checksum as 8 hex characters.
def make_key(env, id_hex, secret_hex):
    body = f"exa_{env}_{id_hex}_{secret_hex}"
    return body  # not finished: add an underscore and the checksum of the body
