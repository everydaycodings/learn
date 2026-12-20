# How far is b from row·s on the clock? A signed number from -48 to 48 (for q = 97): the short way round.
def residual(row, s, b, q):
    return b - dot_mod(row, s, q)  # not finished: this ignores that the clock wraps
