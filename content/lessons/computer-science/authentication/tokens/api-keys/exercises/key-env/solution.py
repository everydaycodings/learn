# Return the environment ("live" or "test") that a key is for. The key is pieces joined by underscores: service, environment, id, secret, checksum.
def key_env(key):
    return key.split("_")[1]
