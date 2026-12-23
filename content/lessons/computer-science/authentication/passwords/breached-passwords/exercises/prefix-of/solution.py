# The first 5 characters of a SHA-1 hash, in upper case: the only part sent to the service.
def prefix_of(hash):
    return hash[:5].upper()
