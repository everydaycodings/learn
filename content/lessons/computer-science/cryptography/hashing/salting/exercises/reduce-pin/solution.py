# Turn a hash (64 hex characters) into a PIN: the first 8 hex characters as a number, plus col,
# remainder after dividing by 10000, written as exactly 4 characters.
def reduce_pin(hash, col):
    n = (int(hash[:8], 16) + col) % 10000
    return str(n).zfill(4)
