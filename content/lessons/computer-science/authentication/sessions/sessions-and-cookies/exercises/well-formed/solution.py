# True only for a string of exactly 32 lowercase hex characters (0 to 9, a to f): the shape of a session id.
def well_formed(id):
    return len(id) == 32 and all(c in "0123456789abcdef" for c in id)
